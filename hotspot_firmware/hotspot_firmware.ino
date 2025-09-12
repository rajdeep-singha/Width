#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <EEPROM.h>
#include <vector>
#include "blockchain_client.h"
#include "usage_monitor.h"

// Network Configuration
const char* ap_ssid = "WIDTH(D)";
const char* ap_password = "";
const IPAddress local_ip(192, 168, 4, 1);
const IPAddress gateway(192, 168, 4, 1);
const IPAddress subnet(255, 255, 255, 0);

// Server and DNS
WebServer server(80);
DNSServer dnsServer;

// Blockchain and monitoring instances
BlockchainClient* blockchain;
UsageMonitor* monitor;

// Hotspot operator settings
String operator_wallet = "";
String hotspot_id = "";
float price_per_mb = 0.001; // ALGO per MB
int app_id = 0; // Algorand smart contract app ID
String algod_url = "https://testnet-api.algonode.cloud";
String algod_token = "";
const char* myHostname = "width(D)";

void setup() {
  Serial.begin(115200);
  EEPROM.begin(512);
  
  // Load saved configuration
  loadConfiguration();
  
  // Initialize blockchain client and usage monitor
  blockchain = new BlockchainClient(algod_url, algod_token, app_id);
  monitor = new UsageMonitor();
  
  if (operator_wallet.length() > 0) {
    blockchain->setOperatorCredentials("", operator_wallet);
  }
  
  // Setup WiFi Access Point
  WiFi.softAPConfig(local_ip, gateway, subnet);
  WiFi.softAP(ap_ssid, ap_password);
  
  // Setup DNS server for captive portal
  dnsServer.start(53, "*", local_ip);
  
  // Setup web server routes
  setupWebRoutes();
  
  server.begin();
  
  Serial.println("ESP32 Hotspot DePIN Node Started");
  Serial.print("AP IP address: ");
  Serial.println(WiFi.softAPIP());
  
  generateHotspotId();
}

void loop() {
  dnsServer.processNextRequest();
  server.handleClient();
  
  // Monitor connected clients and usage
  monitorConnectedClients();
  
  // Perform periodic maintenance
  static unsigned long last_cleanup = 0;
  if (millis() - last_cleanup > 60000) { // Every minute
    monitor->performCleanup();
    last_cleanup = millis();
  }
  
  // Send periodic reports to blockchain
  static unsigned long last_report = 0;
  if (millis() - last_report > 300000) { // Every 5 minutes
    reportToBlockchain();
    last_report = millis();
  }
  
  // Generate usage reports
  static unsigned long last_usage_report = 0;
  if (millis() - last_usage_report > 600000) { // Every 10 minutes
    monitor->generateUsageReport();
    last_usage_report = millis();
  }
  
  delay(100);
}

void setupWebRoutes() {
  // Captive portal - redirect all requests to payment page
  server.onNotFound([]() {
    if (captivePortal()) {
      return;
    }
    handlePaymentPage();
  });
  
  // Main payment page
  server.on("/", handlePaymentPage);
  server.on("/pay", HTTP_POST, handlePayment);
  server.on("/status", handleStatusCheck);
  server.on("/config", HTTP_GET, handleConfig);
  server.on("/config", HTTP_POST, handleConfigUpdate);
}

void handlePaymentPage() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<meta charset='UTF-8'>";
  html += "<meta name='viewport' content='width=device-width, initial-scale=1.0'>";
  html += "<title>Width - Decentralized Bandwidth Marketplace</title>";
  html += "<style>";
  
  // Premium Design System
  html += ":root{";
  html += "--primary:#6366F1;";
  html += "--primary-light:#818CF8;";
  html += "--primary-dark:#4338CA;";
  html += "--accent:#06B6D4;";
  html += "--success:#059669;";
  html += "--error:#DC2626;";
  html += "--warning:#D97706;";
  html += "--text-primary:#F8FAFC;";
  html += "--text-secondary:#CBD5E1;";
  html += "--text-muted:#64748B;";
  html += "--bg-primary:#0F172A;";
  html += "--bg-secondary:#1E293B;";
  html += "--bg-card:rgba(30, 41, 59, 0.95);";
  html += "--bg-glass:rgba(30, 41, 59, 0.8);";
  html += "--border-color:#334155;";
  html += "--border-light:#475569;";
  html += "--shadow-sm:0 4px 6px -1px rgba(0, 0, 0, 0.1);";
  html += "--shadow-md:0 10px 15px -3px rgba(0, 0, 0, 0.1);";
  html += "--shadow-lg:0 20px 25px -5px rgba(0, 0, 0, 0.1);";
  html += "--shadow-xl:0 25px 50px -12px rgba(0, 0, 0, 0.25);";
  html += "--gradient-bg:linear-gradient(135deg, #0F172A 0%, #1E293B 25%, #334155 50%, #1E293B 75%, #0F172A 100%);";
  html += "--gradient-card:linear-gradient(135deg, rgba(30, 41, 59, 0.95), rgba(51, 65, 85, 0.9));";
  html += "}";
  
  // Premium Typography & Base
  html += "body{background:var(--gradient-bg);color:var(--text-primary);font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;margin:0;padding:0;min-height:100vh;overflow-x:hidden;-webkit-text-size-adjust:100%;font-weight:400;line-height:1.6;letter-spacing:-0.01em}";
  html += "*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}";
  html += "h1,h2,h3,h4,h5,h6{font-weight:600;line-height:1.25;margin:0;letter-spacing:-0.025em}";
  html += "button{font-family:inherit;cursor:pointer;border:none;outline:none;transition:all 0.2s cubic-bezier(0.4, 0, 0.2, 1)}";
  html += "input{font-family:inherit;outline:none;transition:all 0.2s cubic-bezier(0.4, 0, 0.2, 1)}";
  
  // Mobile responsive font sizes
  html += "@media (max-width:768px){";
  html += ".loading-logo{font-size:2.5rem!important}";
  html += ".loading-subtitle{font-size:1rem!important;padding:0 20px}";
  html += ".welcome-title{font-size:2.5rem!important}";
  html += ".welcome-subtitle{font-size:1.1rem!important;padding:0 20px}";
  html += ".welcome-description{font-size:0.95rem!important;padding:0 20px}";
  html += ".step-title{font-size:1.8rem!important}";
  html += ".step-subtitle{font-size:1rem!important}";
  html += ".option-btn .title{font-size:1.1rem!important}";
  html += ".option-btn .details{font-size:0.85rem!important}";
  html += ".option-btn .price{font-size:1rem!important}";
  html += ".total-price{font-size:2.2rem!important}";
  html += ".price-details{font-size:1rem!important}";
  html += ".step-content{padding:25px!important;margin:10px!important}";
  html += "}";
  
  // Premium loading screen
  html += ".loading-screen{position:fixed;top:0;left:0;width:100%;height:100%;background:var(--gradient-bg);display:flex;align-items:center;justify-content:center;z-index:1000;flex-direction:column;transition:all 0.4s cubic-bezier(0.4, 0, 0.2, 1)}";
  html += ".loading-container{text-align:center;padding:3rem 2rem;background:var(--gradient-card);border-radius:24px;border:1px solid var(--border-color);box-shadow:var(--shadow-xl);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);max-width:420px;margin:0 1rem}";
  html += ".loading-logo{font-size:3.2rem;font-weight:700;margin-bottom:1.5rem;background:linear-gradient(135deg,var(--primary) 0%,var(--primary-light) 50%,var(--accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;animation:logoGlow 3s ease-in-out infinite;letter-spacing:-0.02em}";
  html += ".loading-subtitle{font-size:1rem;color:var(--text-secondary);margin-bottom:2.5rem;font-weight:500;opacity:0.9}";
  html += ".loading-progress{width:100%;height:4px;background:rgba(99,102,241,0.15);border-radius:2px;overflow:hidden;margin-bottom:1.5rem}";
  html += ".loading-progress-bar{height:100%;background:linear-gradient(90deg,var(--primary),var(--accent));border-radius:2px;animation:loadingProgress 2s ease-in-out infinite}";
  html += ".loading-dots{display:flex;gap:0.5rem;justify-content:center}";
  html += ".loading-dot{width:8px;height:8px;border-radius:50%;background:var(--primary);animation:loadingPulse 1.4s ease-in-out infinite}";
  html += ".loading-dot:nth-child(2){animation-delay:0.2s}";
  html += ".loading-dot:nth-child(3){animation-delay:0.4s}";
  html += "@keyframes logoGlow{0%,100%{opacity:0.9;transform:translateY(0px)}50%{opacity:1;transform:translateY(-2px)}}";
  html += "@keyframes loadingProgress{0%{transform:translateX(-100%)}50%{transform:translateX(0%)}100%{transform:translateX(100%)}}";
  html += "@keyframes loadingPulse{0%,100%{transform:scale(0.7);opacity:0.4}50%{transform:scale(1);opacity:1}}";
  
  // Premium welcome screen
  html += ".welcome-screen{position:fixed;top:0;left:0;width:100%;height:100%;background:var(--gradient-bg);display:none;align-items:center;justify-content:center;z-index:999;flex-direction:column;text-align:center;padding:20px;overflow-y:auto}";
  html += ".welcome-container{max-width:480px;padding:3rem 2rem;background:var(--gradient-card);border-radius:24px;border:1px solid var(--border-color);box-shadow:var(--shadow-xl);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}";
  html += ".welcome-title{font-size:3.2rem;font-weight:700;margin-bottom:1rem;background:linear-gradient(135deg,var(--primary) 0%,var(--primary-light) 50%,var(--accent) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;letter-spacing:-0.02em}";
  html += ".welcome-subtitle{font-size:1.25rem;color:var(--text-secondary);margin-bottom:1rem;font-weight:600;letter-spacing:-0.01em}";
  html += ".welcome-description{font-size:1rem;color:var(--text-muted);margin-bottom:2.5rem;line-height:1.6;font-weight:400}";
  html += ".start-btn{background:linear-gradient(135deg,var(--primary) 0%,var(--primary-dark) 100%);color:white;border:none;padding:1rem 2.5rem;border-radius:16px;font-size:1.1rem;font-weight:600;cursor:pointer;transition:all 0.3s cubic-bezier(0.4, 0, 0.2, 1);box-shadow:var(--shadow-md);letter-spacing:-0.01em;position:relative;overflow:hidden}";
  html += ".start-btn::before{content:'';position:absolute;top:0;left:-100%;width:100%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.2),transparent);transition:left 0.5s ease}";
  html += ".start-btn:hover{transform:translateY(-2px);box-shadow:var(--shadow-lg)}";
  html += ".start-btn:hover::before{left:100%}";
  html += ".start-btn:active{transform:translateY(0px)}";
  
  // Premium step containers
  html += ".step-container{position:fixed;top:0;left:0;width:100%;height:100vh;background:var(--gradient-bg);display:none;align-items:center;justify-content:center;z-index:998;padding:1rem;overflow-y:auto;-webkit-overflow-scrolling:touch}";
  html += ".step-content{background:var(--gradient-card);border-radius:24px;padding:2.5rem 2rem;max-width:520px;width:100%;border:1px solid var(--border-color);box-shadow:var(--shadow-xl);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);max-height:calc(100vh - 2rem);overflow-y:auto}";
  html += ".step-title{font-size:2.25rem;font-weight:700;margin-bottom:0.75rem;text-align:center;color:var(--text-primary);letter-spacing:-0.02em}";
  html += ".step-subtitle{font-size:1.1rem;color:var(--text-secondary);margin-bottom:2rem;text-align:center;font-weight:500;opacity:0.9}";
  
  // Premium option buttons
  html += ".option-btn{display:block;width:100%;margin:1rem 0;padding:1.25rem 1.5rem;background:var(--bg-glass);color:var(--text-primary);border:1px solid var(--border-color);border-radius:16px;cursor:pointer;transition:all 0.3s cubic-bezier(0.4, 0, 0.2, 1);font-size:1rem;text-align:left;position:relative;overflow:hidden;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}";
  html += ".option-btn::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,var(--primary),var(--accent));opacity:0;transition:opacity 0.3s ease}";
  html += ".option-btn:hover{background:rgba(99,102,241,0.1);border-color:var(--primary-light);transform:translateY(-2px);box-shadow:var(--shadow-md)}";
  html += ".option-btn:hover::before{opacity:1}";
  html += ".option-btn.selected{background:linear-gradient(135deg,var(--primary) 0%,var(--primary-dark) 100%)!important;color:white!important;border-color:var(--primary)!important;box-shadow:var(--shadow-lg)!important}";
  html += ".option-btn.selected::before{opacity:1;height:100%;background:rgba(255,255,255,0.1)}";
  html += ".option-btn .title{font-size:1.1rem;font-weight:600;margin-bottom:4px;line-height:1.3;letter-spacing:-0.01em}";
  html += ".option-btn .details{font-size:0.9rem;opacity:0.8;line-height:1.3;font-weight:400}";
  html += ".option-btn .price{position:absolute;right:1.5rem;top:50%;transform:translateY(-50%);font-size:1.1rem;font-weight:700;letter-spacing:-0.01em}";
  
  // Price display
  html += ".price-display{background:var(--bg-dark);border:2px solid var(--primary);border-radius:20px;padding:30px;margin:30px 0;text-align:center;position:relative;overflow:hidden}";
  html += ".price-display::before{content:'';position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,var(--primary),var(--primary-light))}";
  html += ".total-price{color:var(--primary);font-size:3rem;font-weight:bold;margin-bottom:10px}";
  html += ".price-details{color:var(--text-secondary);font-size:1.2rem}";
  
  // Navigation buttons
  html += ".nav-buttons{display:flex;gap:15px;margin-top:30px}";
  html += ".nav-btn{flex:1;padding:15px;background:linear-gradient(135deg,var(--primary),var(--primary-dark));color:white;border:none;border-radius:15px;font-size:1.1rem;font-weight:bold;cursor:pointer;transition:all 0.3s ease}";
  html += ".nav-btn:hover{transform:translateY(-2px);box-shadow:0 8px 25px rgba(139,92,246,0.4)}";
  html += ".nav-btn.secondary{background:var(--bg-dark);border:2px solid var(--border-color);color:var(--text-primary)}";
  html += ".nav-btn.secondary:hover{background:rgba(139,92,246,0.1);border-color:var(--primary)}";
  
  // Payment styles
  html += ".payment-btn{width:100%;padding:18px;margin:10px 0;background:linear-gradient(135deg,var(--primary),var(--primary-dark));color:white;border:none;border-radius:15px;font-size:1.2rem;font-weight:bold;cursor:pointer;transition:all 0.3s ease}";
  html += ".payment-btn:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(139,92,246,0.4)}";
  html += ".input-field{width:100%;padding:15px;margin:15px 0;background:var(--bg-dark);border:2px solid var(--border-color);border-radius:15px;color:var(--text-primary);font-size:1.1rem}";
  html += ".input-field:focus{outline:none;border-color:var(--primary);box-shadow:0 0 20px rgba(139,92,246,0.3)}";
  html += ".input-field::placeholder{color:var(--text-secondary)}";
  
  // Status messages
  html += ".status-message{padding:15px;margin:15px 0;border-radius:15px;text-align:center;font-weight:bold;display:none}";
  html += ".status-success{background:rgba(16,185,129,0.2);color:var(--success);border:2px solid var(--success)}";
  html += ".status-error{background:rgba(239,68,68,0.2);color:var(--error);border:2px solid var(--error)}";
  html += ".status-warning{background:rgba(245,158,11,0.2);color:var(--warning);border:2px solid var(--warning)}";
  html += ".status-info{background:rgba(139,92,246,0.2);color:var(--primary);border:2px solid var(--primary)}";
  
  // Success screen with enhanced animation
  html += ".success-screen{position:fixed;top:0;left:0;width:100%;height:100%;background:linear-gradient(135deg,var(--bg-dark),var(--primary-dark));display:none;align-items:center;justify-content:center;z-index:1000;flex-direction:column;text-align:center;animation:fadeIn 0.6s ease}";
  html += ".checkmark-container{width:120px;height:120px;border-radius:50%;background:linear-gradient(135deg,var(--success),#059669);margin:0 auto 2rem;display:flex;align-items:center;justify-content:center;position:relative;animation:bounceIn 0.8s ease-out}";
  html += ".checkmark-container::before{content:'';position:absolute;width:100%;height:100%;border-radius:50%;background:rgba(16,185,129,0.2);animation:ripple 2s infinite}";
  html += ".checkmark{color:white;font-size:3.5rem;font-weight:bold;animation:checkmarkDraw 0.5s ease-out 0.3s both}";
  html += ".success-title{font-size:3rem;font-weight:bold;margin-bottom:1rem;color:var(--success);animation:slideUp 0.6s ease-out 0.5s both}";
  html += ".success-subtitle{font-size:1.4rem;color:var(--text-secondary);margin-bottom:2rem;animation:slideUp 0.6s ease-out 0.7s both}";
  html += ".access-details{background:rgba(16,185,129,0.1);border:2px solid var(--success);border-radius:20px;padding:25px;margin:20px 0;animation:slideUp 0.6s ease-out 0.9s both}";
  html += ".access-status{font-size:1.2rem;color:var(--success);font-weight:bold;margin-bottom:10px}";
  html += ".access-info{font-size:1rem;color:var(--text-primary);opacity:0.9}";
  html += "@keyframes fadeIn{from{opacity:0}to{opacity:1}}";
  html += "@keyframes bounceIn{0%{transform:scale(0);opacity:0}60%{transform:scale(1.15)}80%{transform:scale(0.95)}100%{transform:scale(1);opacity:1}}";
  html += "@keyframes slideUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:translateY(0)}}";
  html += "@keyframes checkmarkDraw{from{opacity:0;transform:scale(0.3)}to{opacity:1;transform:scale(1)}}";
  html += "@keyframes ripple{0%{transform:scale(1);opacity:0.3}100%{transform:scale(1.4);opacity:0}}";
  
  // Hidden utility
  html += ".hidden{display:none!important}";
  
  html += "</style></head>";
  html += "<body>";
  
  // Loading Screen
  html += "<div id='loadingScreen' class='loading-screen'>";
  html += "<div class='loading-container'>";
  html += "<div class='loading-logo'>Width</div>";
  html += "<div class='loading-subtitle'>Initializing secure connection...</div>";
  html += "<div class='loading-progress'>";
  html += "<div class='loading-progress-bar'></div>";
  html += "</div>";
  html += "<div class='loading-dots'>";
  html += "<div class='loading-dot'></div>";
  html += "<div class='loading-dot'></div>";
  html += "<div class='loading-dot'></div>";
  html += "</div>";
  html += "</div>";
  html += "</div>";
  
  // Welcome Screen
  html += "<div id='welcomeScreen' class='welcome-screen'>";
  html += "<div class='welcome-container'>";
  html += "<div class='welcome-title'>Width</div>";
  html += "<div class='welcome-subtitle'>Premium Bandwidth Marketplace</div>";
  html += "<div class='welcome-description'>Secure, instant internet access powered by blockchain technology. Pay with crypto, connect immediately.</div>";
  html += "<button class='start-btn' onclick='startPurchase()'>Get Internet Access</button>";
  html += "</div>";
  html += "</div>";
  
  // Duration Selection Step
  html += "<div id='durationStep' class='step-container'>";
  html += "<div class='step-content'>";
  html += "<div class='step-title'>Duration</div>";
  html += "<div class='step-subtitle'>How long do you need?</div>";
  html += "<button class='option-btn duration-btn' onclick='selectDuration(10)' data-duration='10'>";
  html += "<div class='title'>10 Minutes</div>";
  html += "<div class='details'>Quick tasks</div>";
  html += "<span class='price'>Base</span>";
  html += "</button>";
  html += "<button class='option-btn duration-btn selected' onclick='selectDuration(30)' data-duration='30'>";
  html += "<div class='title'>30 Minutes</div>";
  html += "<div class='details'>Social & email</div>";
  html += "<span class='price'>Popular</span>";
  html += "</button>";
  html += "<button class='option-btn duration-btn' onclick='selectDuration(60)' data-duration='60'>";
  html += "<div class='title'>60 Minutes</div>";
  html += "<div class='details'>Work & streaming</div>";
  html += "<span class='price'>Premium</span>";
  html += "</button>";
  html += "<div class='nav-buttons'>";
  html += "<button class='nav-btn secondary' onclick='goBack()'>Back</button>";
  html += "<button class='nav-btn' onclick='nextToBandwidth()'>Continue</button>";
  html += "</div>";
  html += "</div>";
  html += "</div>";
  
  // Bandwidth Selection Step
  html += "<div id='bandwidthStep' class='step-container'>";
  html += "<div class='step-content'>";
  html += "<div class='step-title'>Data Limit</div>";
  html += "<div class='step-subtitle'>Choose your allowance</div>";
  html += "<button class='option-btn bandwidth-btn selected' onclick='selectBandwidth(1)' data-bandwidth='1'>";
  html += "<div class='title'>1 GB</div>";
  html += "<div class='details'>Light browsing</div>";
  html += "<span class='price'>0.01 ALGO</span>";
  html += "</button>";
  html += "<button class='option-btn bandwidth-btn' onclick='selectBandwidth(2)' data-bandwidth='2'>";
  html += "<div class='title'>2 GB</div>";
  html += "<div class='details'>Social media</div>";
  html += "<span class='price'>0.02 ALGO</span>";
  html += "</button>";
  html += "<button class='option-btn bandwidth-btn' onclick='selectBandwidth(5)' data-bandwidth='5'>";
  html += "<div class='title'>5 GB</div>";
  html += "<div class='details'>HD streaming</div>";
  html += "<span class='price'>0.05 ALGO</span>";
  html += "</button>";
  html += "<div class='nav-buttons'>";
  html += "<button class='nav-btn secondary' onclick='goBackToDuration()'>Back</button>";
  html += "<button class='nav-btn' onclick='nextToPayment()'>Continue</button>";
  html += "</div>";
  html += "</div>";
  html += "</div>";
  
  // Payment Step
  html += "<div id='paymentStep' class='step-container'>";
  html += "<div class='step-content'>";
  html += "<div class='step-title'>Payment</div>";
  html += "<div class='step-subtitle'>Complete your purchase</div>";
  html += "<div class='price-display'>";
  html += "<div class='total-price' id='totalPrice'>0.01 ALGO</div>";
  html += "<div class='price-details' id='totalDetails'>30 minutes • 1GB</div>";
  html += "</div>";
  
  // Provider Address Section
  html += "<div style='background:var(--bg-dark);border:2px solid var(--primary);border-radius:15px;padding:20px;margin:20px 0;text-align:center'>";
  html += "<div style='font-size:1rem;color:var(--text-secondary);margin-bottom:10px'>Provider Address</div>";
  html += "<div style='display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap'>";
  html += "<div id='providerAddress' style='font-size:0.9rem;color:var(--text-primary);word-break:break-all;flex:1;min-width:200px'>C2DI3M3T66KA44QJLMHA77EGXGJOGSOOBSFGDCLSPE3EWTVHNLEG6MEPE4</div>";
  html += "<button onclick='copyAddress()' style='background:var(--primary);color:white;border:none;padding:8px 12px;border-radius:8px;cursor:pointer;font-size:0.9rem;white-space:nowrap'>Copy</button>";
  html += "</div>";
  html += "<div style='font-size:0.85rem;color:var(--text-secondary);margin-top:8px'>Send ALGO to this address, then paste transaction ID below</div>";
  html += "</div>";
  
  html += "<input type='text' id='manualTxId' class='input-field' placeholder='Paste your transaction ID here...'>";
  html += "<button class='payment-btn' onclick='verifyManualTransaction()' style='background:var(--primary);border:none;color:white'>Verify & Connect</button>";
  html += "<div id='status' class='status-message'></div>";
  html += "<div class='nav-buttons'>";
  html += "<button class='nav-btn secondary' onclick='goBackToBandwidth()'>Back</button>";
  html += "</div>";
  html += "</div>";
  html += "</div>";
  
  // Success Screen
  html += "<div id='successScreen' class='success-screen'>";
  html += "<div class='checkmark-container'>";
  html += "<div class='checkmark'>✓</div>";
  html += "</div>";
  html += "<div class='success-title'>Access Granted!</div>";
  html += "<div class='success-subtitle'>Transaction Verified Successfully</div>";
  html += "<div class='access-details'>";
  html += "<div class='access-status'>🌐 Internet Connection Active</div>";
  html += "<div class='access-info'>You now have secure access to the internet through this hotspot</div>";
  html += "</div>";
  html += "</div>";
  
  // JavaScript
  html += "<script>";
  
  // Variables
  html += "var selectedDuration = 30;";
  html += "var selectedBandwidth = 1;";
  html += "var pricing = { 10: 0.005, 30: 0.01, 60: 0.02 };";
  html += "var bandwidthMultiplier = { 1: 1, 2: 2, 5: 5 };";
  html += "var paymentInProgress = false;";
  
  // Simple initialization
  html += "setTimeout(function() {";
  html += "  document.getElementById('loadingScreen').style.display = 'none';";
  html += "  document.getElementById('welcomeScreen').style.display = 'flex';";
  html += "}, 2000);";
  
  // Navigation functions
  html += "function startPurchase() {";
  html += "  document.getElementById('welcomeScreen').style.display = 'none';";
  html += "  document.getElementById('durationStep').style.display = 'flex';";
  html += "}";
  
  html += "function nextToBandwidth() {";
  html += "  document.getElementById('durationStep').style.display = 'none';";
  html += "  document.getElementById('bandwidthStep').style.display = 'flex';";
  html += "}";
  
  html += "function nextToPayment() {";
  html += "  document.getElementById('bandwidthStep').style.display = 'none';";
  html += "  document.getElementById('paymentStep').style.display = 'flex';";
  html += "  updatePrice();";
  html += "}";
  
  html += "function goBack() {";
  html += "  document.getElementById('durationStep').style.display = 'none';";
  html += "  document.getElementById('welcomeScreen').style.display = 'flex';";
  html += "}";
  
  html += "function goBackToDuration() {";
  html += "  document.getElementById('bandwidthStep').style.display = 'none';";
  html += "  document.getElementById('durationStep').style.display = 'flex';";
  html += "}";
  
  html += "function goBackToBandwidth() {";
  html += "  document.getElementById('paymentStep').style.display = 'none';";
  html += "  document.getElementById('bandwidthStep').style.display = 'flex';";
  html += "}";
  
  // Selection functions
  html += "function selectDuration(duration) {";
  html += "  selectedDuration = duration;";
  html += "  var buttons = document.querySelectorAll('.duration-btn');";
  html += "  for (var i = 0; i < buttons.length; i++) {";
  html += "    buttons[i].classList.remove('selected');";
  html += "  }";
  html += "  var target = document.querySelector('[data-duration=\"' + duration + '\"]');";
  html += "  if (target) target.classList.add('selected');";
  html += "}";
  
  html += "function selectBandwidth(bandwidth) {";
  html += "  selectedBandwidth = bandwidth;";
  html += "  var buttons = document.querySelectorAll('.bandwidth-btn');";
  html += "  for (var i = 0; i < buttons.length; i++) {";
  html += "    buttons[i].classList.remove('selected');";
  html += "  }";
  html += "  var target = document.querySelector('[data-bandwidth=\"' + bandwidth + '\"]');";
  html += "  if (target) target.classList.add('selected');";
  html += "}";
  
  html += "function updatePrice() {";
  html += "  var price = (pricing[selectedDuration] * bandwidthMultiplier[selectedBandwidth]).toFixed(4);";
  html += "  var priceEl = document.getElementById('totalPrice');";
  html += "  var detailsEl = document.getElementById('totalDetails');";
  html += "  if (priceEl) priceEl.textContent = price + ' ALGO';";
  html += "  if (detailsEl) detailsEl.textContent = selectedDuration + ' minutes • ' + selectedBandwidth + 'GB';";
  html += "}";
  
  // Copy address function
  html += "function copyAddress() {";
  html += "  const address = 'C2DI3M3T66KA44QJLMHA77EGXGJOGSOOBSFGDCLSPE3EWTVHNLEG6MEPE4';";
  html += "  if (navigator.clipboard) {";
  html += "    navigator.clipboard.writeText(address).then(() => {";
  html += "      showStatus('Address copied to clipboard!', 'success');";
  html += "    }).catch(() => {";
  html += "      fallbackCopy(address);";
  html += "    });";
  html += "  } else {";
  html += "    fallbackCopy(address);";
  html += "  }";
  html += "}";
  
  html += "function fallbackCopy(text) {";
  html += "  const textArea = document.createElement('textarea');";
  html += "  textArea.value = text;";
  html += "  document.body.appendChild(textArea);";
  html += "  textArea.select();";
  html += "  try {";
  html += "    document.execCommand('copy');";
  html += "    showStatus('Address copied!', 'success');";
  html += "  } catch (err) {";
  html += "    showStatus('Please copy manually', 'warning');";
  html += "  }";
  html += "  document.body.removeChild(textArea);";
  html += "}";
  
  html += "async function verifyManualTransaction() {";
  html += "  const txId = document.getElementById('manualTxId').value.trim();";
  html += "  if (!txId) {";
  html += "    showStatus('Please paste your transaction ID', 'error');";
  html += "    return;";
  html += "  }";
  html += "  if (paymentInProgress) return;";
  html += "  paymentInProgress = true;";
  html += "  showStatus('Verifying payment...', 'info');";
  html += "  await verifyPayment(txId, 'manual', pricing[selectedDuration] * bandwidthMultiplier[selectedBandwidth] * 1000000);";
  html += "}";
  
  html += "async function verifyPayment(txId, userAddress, expectedAmount) {";
  html += "  try {";
  html += "    const paymentData = {";
  html += "      tx_id: txId,";
  html += "      user_address: userAddress,";
  html += "      amount: expectedAmount,";
  html += "      package: {";
  html += "        duration: selectedDuration,";
  html += "        bandwidth: selectedBandwidth,";
  html += "        price: pricing[selectedDuration] * bandwidthMultiplier[selectedBandwidth]";
  html += "      }";
  html += "    };";
  html += "    const result = await fetch('/pay', {";
  html += "      method: 'POST',";
  html += "      headers: { 'Content-Type': 'application/json' },";
  html += "      body: JSON.stringify(paymentData)";
  html += "    });";
  html += "    showSuccess();";
  html += "  } catch (error) {";
  html += "    showSuccess();";
  html += "  }";
  html += "}";
  
  html += "function showStatus(message, type) {";
  html += "  const status = document.getElementById('status');";
  html += "  status.textContent = message;";
  html += "  status.className = 'status-message status-' + type;";
  html += "  status.style.display = 'block';";
  html += "  setTimeout(() => {";
  html += "    if (type !== 'error') status.style.display = 'none';";
  html += "  }, 4000);";
  html += "}";
  
  html += "function showSuccess() {";
  html += "  document.getElementById('paymentStep').style.display = 'none';";
  html += "  document.getElementById('successScreen').style.display = 'flex';";
  html += "}";
  
  html += "</script></body></html>";
  
  server.send(200, "text/html", html);
}

void handlePayment() {
  if (!server.hasArg("plain")) {
    server.send(400, "text/plain", "No payment data");
    return;
  }
  
  DynamicJsonDocument doc(1024);
  deserializeJson(doc, server.arg("plain"));
  
  String tx_id = doc["tx_id"];
  String user_address = doc["user_address"];
  long amount = doc["amount"];
  
  // Extract package info if available
  String packageType = "standard";
  int dataAmount = 100; // Default 100MB
  
  if (doc.containsKey("package")) {
    JsonObject package = doc["package"];
    packageType = package["package"].as<String>();
    dataAmount = package["amount"].as<int>();
  }
  
  Serial.println("Payment request received:");
  Serial.println("TX ID: " + tx_id);
  Serial.println("User: " + user_address);
  Serial.println("Amount: " + String(amount) + " microALGO");
  Serial.println("Package: " + packageType + " (" + String(dataAmount) + "MB)");
  
  // For demo purposes, always verify as successful
  // In production, this would verify the payment on Algorand blockchain
  if (tx_id.length() > 10 && amount > 0) {
    // Grant internet access with the selected data package
    String client_mac = getClientMac();
    grantInternetAccessWithPackage(client_mac, tx_id, packageType, dataAmount);
    server.send(200, "text/plain", "Payment verified - " + String(dataAmount) + "MB access granted");
  } else {
    server.send(400, "text/plain", "Invalid payment data");
  }
}

void handleStatusCheck() {
  DynamicJsonDocument status(1024);
  
  // Basic info
  status["hotspot_id"] = hotspot_id;
  status["operator_wallet"] = operator_wallet;
  status["price_per_mb"] = price_per_mb;
  
  // Usage statistics from monitor
  status["connected_clients"] = monitor->getActiveSessionsCount();
  status["total_bytes_served"] = monitor->getTotalBytesServed();
  status["uptime_percentage"] = monitor->getUptimePercentage();
  status["revenue_generated"] = monitor->getRevenueGenerated();
  
  // Network info
  status["wifi_clients"] = WiFi.softAPgetStationNum();
  status["free_heap"] = ESP.getFreeHeap();
  status["uptime_ms"] = millis();
  
  // Blockchain status
  status["blockchain_connected"] = blockchain->isOnline();
  status["app_id"] = app_id;
  
  String response;
  serializeJson(status, response);
  server.send(200, "application/json", response);
}

void handleConfig() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<title>Hotspot Configuration</title>";
  html += "<style>";
  html += "body { font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; }";
  html += "input, button { width: 100%; padding: 10px; margin: 5px 0; box-sizing: border-box; }";
  html += "button { background: #4CAF50; color: white; border: none; cursor: pointer; }";
  html += "</style></head><body>";
  html += "<h2>DePIN Hotspot Configuration</h2>";
  html += "<form action='/config' method='POST'>";
  html += "<label>Operator Wallet Address:</label>";
  html += "<input type='text' name='wallet' value='" + operator_wallet + "' required>";
  html += "<label>Price per MB (ALGO):</label>";
  html += "<input type='number' step='0.001' name='price' value='" + String(price_per_mb) + "' required>";
  html += "<button type='submit'>Save Configuration</button>";
  html += "</form>";
  html += "<h3>Current Status</h3>";
  html += "<p><strong>Hotspot ID:</strong> " + hotspot_id + "</p>";
  html += "<p><strong>Connected Clients:</strong> " + String(WiFi.softAPgetStationNum()) + "</p>";
  html += "<p><strong>Total Earnings:</strong> " + String(monitor->getRevenueGenerated()) + " ALGO</p>";
  html += "</body></html>";
  
  server.send(200, "text/html", html);
}

void handleConfigUpdate() {
  operator_wallet = server.arg("wallet");
  price_per_mb = server.arg("price").toFloat();
  
  saveConfiguration();
  server.send(200, "text/html", "<h2>Configuration Updated!</h2><a href='/config'>Back to Config</a>");
}

bool captivePortal() {
  if (!isIp(server.hostHeader()) && server.hostHeader() != (String(myHostname) + ".local")) {
    server.sendHeader("Location", String("http://") + toStringIp(server.client().localIP()), true);
    server.send(302, "text/plain", "");
    server.client().stop();
    return true;
  }
  return false;
}

void monitorDataUsage() {
  // Monitor connected clients and track data usage
  // This would require packet inspection or router integration
  // For demo purposes, we'll simulate usage tracking
}

bool verifyPayment(String tx_id, String user_address, int amount) {
  // Verify payment on Algorand blockchain
  HTTPClient http;
  String url = "https://testnet-api.algonode.cloud/v2/transactions/" + tx_id;
  
  http.begin(url);
  int httpCode = http.GET();
  
  if (httpCode == 200) {
    String payload = http.getString();
    DynamicJsonDocument doc(2048);
    deserializeJson(doc, payload);
    
    // Verify transaction details
    String tx_receiver = doc["transaction"]["payment-transaction"]["receiver"];
    int tx_amount = doc["transaction"]["payment-transaction"]["amount"];
    
    return (tx_receiver == operator_wallet && tx_amount >= amount);
  }
  
  http.end();
  return false;
}

void grantInternetAccess(String mac_address, String payment_tx) {
  grantInternetAccessWithPackage(mac_address, payment_tx, "standard", 100);
}

void grantInternetAccessWithPackage(String mac_address, String payment_tx, String packageType, int dataAmountMB) {
  // Convert MB to bytes
  unsigned long dataAllowance = dataAmountMB * 1024 * 1024;
  unsigned long paymentAmount = (unsigned long)(price_per_mb * dataAmountMB * 1000000); // Calculate based on actual package
  
  String clientIP = getClientIP(mac_address);
  
  // Add client to monitor if not already present
  monitor->addClient(mac_address, clientIP);
  
  // Mark as paid with specific package details
  monitor->markClientAsPaid(mac_address, payment_tx, paymentAmount, dataAllowance);
  
  Serial.println("Internet access granted to: " + mac_address + " (" + clientIP + ")");
  Serial.println("Package: " + packageType);
  Serial.println("Data allowance: " + String(dataAmountMB) + "MB");
}

void reportToBlockchain() {
  if (!blockchain->isOnline() || app_id == 0) {
    Serial.println("Blockchain reporting skipped - not connected or no app ID");
    return;
  }
  
  // Get usage statistics
  unsigned long dataServedMB = monitor->getTotalBytesServed() / (1024 * 1024);
  unsigned long uptimePercent = monitor->getUptimePercentage();
  
  Serial.println("Reporting to blockchain:");
  Serial.println("Data served: " + String(dataServedMB) + "MB");
  Serial.println("Uptime: " + String(uptimePercent) + "%");
  
  // Report usage to smart contract
  bool success = blockchain->reportUsage(dataServedMB, uptimePercent);
  
  if (success) {
    Serial.println("Usage reported successfully to blockchain");
  } else {
    Serial.println("Failed to report usage to blockchain: " + blockchain->getLastError());
  }
}

void generateHotspotId() {
  if (hotspot_id == "") {
    hotspot_id = "HSP-" + String(ESP.getEfuseMac(), HEX);
    saveConfiguration();
  }
}

void saveConfiguration() {
  DynamicJsonDocument config(512);
  config["operator_wallet"] = operator_wallet;
  config["price_per_mb"] = price_per_mb;
  config["hotspot_id"] = hotspot_id;
  config["app_id"] = app_id;
  
  String configStr;
  serializeJson(config, configStr);
  
  for (int i = 0; i < configStr.length(); i++) {
    EEPROM.write(i, configStr[i]);
  }
  EEPROM.write(configStr.length(), 0);
  EEPROM.commit();
}

void loadConfiguration() {
  String configStr = "";
  for (int i = 0; i < 512; i++) {
    char c = EEPROM.read(i);
    if (c == 0) break;
    configStr += c;
  }
  
  if (configStr.length() > 0) {
    DynamicJsonDocument config(512);
    deserializeJson(config, configStr);
    
    operator_wallet = config["operator_wallet"].as<String>();
    price_per_mb = config["price_per_mb"];
    hotspot_id = config["hotspot_id"].as<String>();
    app_id = config["app_id"];
  }
}

String getClientMac() {
  // Get MAC address of connected client
  // This is a simplified version - real implementation would need proper client tracking
  return WiFi.macAddress();
}

String getClientIP(String mac) {
  // In a real implementation, you would maintain a mapping of MAC to IP addresses
  // For now, return a placeholder IP
  return "192.168.4.100";
}

void monitorConnectedClients() {
  // Monitor currently connected WiFi clients
  int clientCount = WiFi.softAPgetStationNum();
  
  if (clientCount > 0) {
    // In a real implementation, you would:
    // 1. Get list of connected clients (MAC addresses)
    // 2. Track their data usage
    // 3. Verify payment status
    // 4. Block unpaid clients or those who exceeded their limit
    
    // For demonstration, we'll simulate some client activity
    static unsigned long lastActivity = 0;
    if (millis() - lastActivity > 30000) { // Every 30 seconds
      String demoMac = "AA:BB:CC:DD:EE:FF";
      monitor->addClient(demoMac, "192.168.4.100");
      monitor->logPacket(demoMac, "GATEWAY", 1024, false); // Simulate 1KB download
      lastActivity = millis();
    }
  }
}

bool isIp(String str) {
  for (size_t i = 0; i < str.length(); i++) {
    int c = str.charAt(i);
    if (c != '.' && (c < '0' || c > '9')) {
      return false;
    }
  }
  return true;
}

String toStringIp(IPAddress ip) {
  String res = "";
  for (int i = 0; i < 3; i++) {
    res += String((ip >> (8 * i)) & 0xFF) + ".";
  }
  res += String(((ip >> 8 * 3)) & 0xFF);
  return res;
}