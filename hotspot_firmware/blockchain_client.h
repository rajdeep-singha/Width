#ifndef BLOCKCHAIN_CLIENT_H
#define BLOCKCHAIN_CLIENT_H

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <mbedtls/md.h>
#include <mbedtls/base64.h>

class BlockchainClient {
private:
    String algod_url;
    String algod_token;
    int app_id;
    String operator_private_key;
    String operator_address;
    
    // Helper functions
    String encodeBase64(const uint8_t* data, size_t len);
    String createApplicationCall(String method, String arg1 = "", String arg2 = "");
    bool sendTransaction(String signedTxn);
    String signTransaction(String unsignedTxn);

public:
    BlockchainClient(String url, String token, int appId);
    
    // Configuration
    void setOperatorCredentials(String privateKey, String address);
    
    // Transaction methods
    bool reportUsage(int dataServedMB, int uptimePercent);
    bool verifyPayment(String txId, String expectedSender, long expectedAmount);
    bool claimRewards();
    
    // Query methods
    JsonDocument getHotspotStats();
    JsonDocument getTransactionInfo(String txId);
    
    // Utility methods
    bool isOnline();
    String getLastError();
};

// Implementation
BlockchainClient::BlockchainClient(String url, String token, int appId) {
    algod_url = url;
    algod_token = token;
    app_id = appId;
}

void BlockchainClient::setOperatorCredentials(String privateKey, String address) {
    operator_private_key = privateKey;
    operator_address = address;
}

bool BlockchainClient::reportUsage(int dataServedMB, int uptimePercent) {
    if (!isOnline()) {
        Serial.println("Blockchain client offline");
        return false;
    }
    
    try {
        // Get suggested parameters
        HTTPClient http;
        http.begin(algod_url + "/v2/transactions/params");
        if (algod_token.length() > 0) {
            http.addHeader("X-Algo-API-Token", algod_token);
        }
        
        int httpCode = http.GET();
        if (httpCode != 200) {
            Serial.println("Failed to get transaction params");
            http.end();
            return false;
        }
        
        String response = http.getString();
        http.end();
        
        DynamicJsonDocument paramsDoc(1024);
        deserializeJson(paramsDoc, response);
        
        // Create application call transaction
        DynamicJsonDocument txnDoc(1024);
        txnDoc["from"] = operator_address;
        txnDoc["type"] = "appl";
        txnDoc["appid"] = app_id;
        txnDoc["apaa"] = JsonArray();
        
        // Encode arguments as base64
        txnDoc["apaa"][0] = encodeBase64((uint8_t*)"report_usage", 12);
        
        String dataArg = String(dataServedMB);
        txnDoc["apaa"][1] = encodeBase64((uint8_t*)dataArg.c_str(), dataArg.length());
        
        String uptimeArg = String(uptimePercent);
        txnDoc["apaa"][2] = encodeBase64((uint8_t*)uptimeArg.c_str(), uptimeArg.length());
        
        txnDoc["fee"] = paramsDoc["min-fee"];
        txnDoc["fv"] = paramsDoc["last-round"];
        txnDoc["lv"] = paramsDoc["last-round"].as<int>() + 1000;
        txnDoc["gh"] = paramsDoc["genesis-hash"];
        txnDoc["gen"] = paramsDoc["genesis-id"];
        
        String txnJson;
        serializeJson(txnDoc, txnJson);
        
        // In a real implementation, you would sign this transaction
        // For now, we'll just log the attempt
        Serial.println("Usage report prepared: " + txnJson);
        
        return true;
        
    } catch (const std::exception& e) {
        Serial.println("Error reporting usage: " + String(e.what()));
        return false;
    }
}

bool BlockchainClient::verifyPayment(String txId, String expectedSender, long expectedAmount) {
    if (!isOnline()) {
        return false;
    }
    
    try {
        HTTPClient http;
        String url = algod_url + "/v2/transactions/" + txId;
        http.begin(url);
        
        if (algod_token.length() > 0) {
            http.addHeader("X-Algo-API-Token", algod_token);
        }
        
        int httpCode = http.GET();
        if (httpCode != 200) {
            Serial.println("Transaction not found: " + txId);
            http.end();
            return false;
        }
        
        String response = http.getString();
        http.end();
        
        DynamicJsonDocument doc(2048);
        deserializeJson(doc, response);
        
        // Verify transaction details
        if (doc["transaction"]["type"] != "pay") {
            Serial.println("Not a payment transaction");
            return false;
        }
        
        String sender = doc["transaction"]["sender"];
        String receiver = doc["transaction"]["payment-transaction"]["receiver"];
        long amount = doc["transaction"]["payment-transaction"]["amount"];
        
        bool isValid = (sender == expectedSender && 
                       receiver == operator_address && 
                       amount >= expectedAmount);
        
        if (isValid) {
            Serial.println("Payment verified successfully");
        } else {
            Serial.println("Payment verification failed");
            Serial.println("Expected sender: " + expectedSender + ", Got: " + sender);
            Serial.println("Expected receiver: " + operator_address + ", Got: " + receiver);
            Serial.println("Expected amount: " + String(expectedAmount) + ", Got: " + String(amount));
        }
        
        return isValid;
        
    } catch (const std::exception& e) {
        Serial.println("Error verifying payment: " + String(e.what()));
        return false;
    }
}

JsonDocument BlockchainClient::getHotspotStats() {
    DynamicJsonDocument stats(1024);
    
    if (!isOnline()) {
        stats["error"] = "Offline";
        return stats;
    }
    
    try {
        HTTPClient http;
        String url = algod_url + "/v2/applications/" + String(app_id);
        http.begin(url);
        
        if (algod_token.length() > 0) {
            http.addHeader("X-Algo-API-Token", algod_token);
        }
        
        int httpCode = http.GET();
        if (httpCode == 200) {
            String response = http.getString();
            deserializeJson(stats, response);
        } else {
            stats["error"] = "HTTP " + String(httpCode);
        }
        
        http.end();
        
    } catch (const std::exception& e) {
        stats["error"] = String(e.what());
    }
    
    return stats;
}

bool BlockchainClient::isOnline() {
    return WiFi.status() == WL_CONNECTED;
}

String BlockchainClient::getLastError() {
    // Implementation for error tracking
    return "No error";
}

String BlockchainClient::encodeBase64(const uint8_t* data, size_t len) {
    size_t olen;
    mbedtls_base64_encode(nullptr, 0, &olen, data, len);
    
    uint8_t* encoded = new uint8_t[olen];
    mbedtls_base64_encode(encoded, olen, &olen, data, len);
    
    String result = String((char*)encoded);
    delete[] encoded;
    
    return result;
}

#endif // BLOCKCHAIN_CLIENT_H