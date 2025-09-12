#ifndef USAGE_MONITOR_H
#define USAGE_MONITOR_H

#include <WiFi.h>
#include <vector>
#include <map>

struct ClientSession {
    String mac_address;
    String ip_address;
    unsigned long connect_time;
    unsigned long last_activity;
    unsigned long bytes_uploaded;
    unsigned long bytes_downloaded;
    bool is_paid;
    String payment_tx_id;
    unsigned long paid_amount;
    unsigned long data_allowance; // in bytes
};

struct DataPacket {
    String src_mac;
    String dst_mac;
    size_t packet_size;
    unsigned long timestamp;
    bool is_upload; // true for upload, false for download
};

class UsageMonitor {
private:
    std::vector<ClientSession> active_sessions;
    std::vector<DataPacket> packet_log;
    unsigned long last_cleanup;
    unsigned long last_report;
    
    // Statistics
    unsigned long total_bytes_served;
    unsigned long total_sessions;
    unsigned long uptime_start;
    unsigned long last_downtime;
    
    // Configuration
    size_t max_packet_log_size = 1000;
    unsigned long session_timeout_ms = 300000; // 5 minutes
    unsigned long cleanup_interval_ms = 60000;  // 1 minute
    unsigned long report_interval_ms = 300000;  // 5 minutes

public:
    UsageMonitor();
    
    // Client management
    bool addClient(String mac, String ip);
    bool removeClient(String mac);
    ClientSession* findClient(String mac);
    void updateClientActivity(String mac);
    
    // Payment management
    bool markClientAsPaid(String mac, String txId, unsigned long amount, unsigned long dataAllowance);
    bool hasValidPayment(String mac);
    bool isWithinDataLimit(String mac);
    
    // Data tracking
    void logPacket(String srcMac, String dstMac, size_t size, bool isUpload);
    void updateClientUsage(String mac, size_t bytes, bool isUpload);
    
    // Statistics
    unsigned long getTotalBytesServed();
    unsigned long getActiveSessionsCount();
    unsigned long getUptimePercentage();
    float getRevenueGenerated();
    
    // Maintenance
    void performCleanup();
    void generateUsageReport();
    
    // Data export
    String getSessionsJSON();
    String getUsageStatsJSON();
    
    // Configuration
    void setReportInterval(unsigned long intervalMs);
    void setSessionTimeout(unsigned long timeoutMs);
};

// Implementation
UsageMonitor::UsageMonitor() {
    uptime_start = millis();
    last_cleanup = millis();
    last_report = millis();
    total_bytes_served = 0;
    total_sessions = 0;
    last_downtime = 0;
}

bool UsageMonitor::addClient(String mac, String ip) {
    // Check if client already exists
    for (auto& session : active_sessions) {
        if (session.mac_address == mac) {
            // Update existing session
            session.ip_address = ip;
            session.last_activity = millis();
            return true;
        }
    }
    
    // Add new client
    ClientSession newSession;
    newSession.mac_address = mac;
    newSession.ip_address = ip;
    newSession.connect_time = millis();
    newSession.last_activity = millis();
    newSession.bytes_uploaded = 0;
    newSession.bytes_downloaded = 0;
    newSession.is_paid = false;
    newSession.payment_tx_id = "";
    newSession.paid_amount = 0;
    newSession.data_allowance = 0;
    
    active_sessions.push_back(newSession);
    total_sessions++;
    
    Serial.println("Client added: " + mac + " (" + ip + ")");
    return true;
}

bool UsageMonitor::removeClient(String mac) {
    for (auto it = active_sessions.begin(); it != active_sessions.end(); ++it) {
        if (it->mac_address == mac) {
            Serial.println("Client removed: " + mac);
            active_sessions.erase(it);
            return true;
        }
    }
    return false;
}

ClientSession* UsageMonitor::findClient(String mac) {
    for (auto& session : active_sessions) {
        if (session.mac_address == mac) {
            return &session;
        }
    }
    return nullptr;
}

void UsageMonitor::updateClientActivity(String mac) {
    ClientSession* client = findClient(mac);
    if (client) {
        client->last_activity = millis();
    }
}

bool UsageMonitor::markClientAsPaid(String mac, String txId, unsigned long amount, unsigned long dataAllowance) {
    ClientSession* client = findClient(mac);
    if (client) {
        client->is_paid = true;
        client->payment_tx_id = txId;
        client->paid_amount = amount;
        client->data_allowance = dataAllowance;
        
        Serial.println("Client marked as paid: " + mac + " (" + txId + ")");
        return true;
    }
    return false;
}

bool UsageMonitor::hasValidPayment(String mac) {
    ClientSession* client = findClient(mac);
    return client && client->is_paid;
}

bool UsageMonitor::isWithinDataLimit(String mac) {
    ClientSession* client = findClient(mac);
    if (!client || !client->is_paid) {
        return false;
    }
    
    unsigned long totalUsed = client->bytes_uploaded + client->bytes_downloaded;
    return totalUsed < client->data_allowance;
}

void UsageMonitor::logPacket(String srcMac, String dstMac, size_t size, bool isUpload) {
    DataPacket packet;
    packet.src_mac = srcMac;
    packet.dst_mac = dstMac;
    packet.packet_size = size;
    packet.timestamp = millis();
    packet.is_upload = isUpload;
    
    packet_log.push_back(packet);
    
    // Maintain log size
    if (packet_log.size() > max_packet_log_size) {
        packet_log.erase(packet_log.begin());
    }
    
    // Update client usage
    String clientMac = isUpload ? srcMac : dstMac;
    updateClientUsage(clientMac, size, isUpload);
}

void UsageMonitor::updateClientUsage(String mac, size_t bytes, bool isUpload) {
    ClientSession* client = findClient(mac);
    if (client) {
        if (isUpload) {
            client->bytes_uploaded += bytes;
        } else {
            client->bytes_downloaded += bytes;
        }
        
        client->last_activity = millis();
        total_bytes_served += bytes;
    }
}

unsigned long UsageMonitor::getTotalBytesServed() {
    return total_bytes_served;
}

unsigned long UsageMonitor::getActiveSessionsCount() {
    return active_sessions.size();
}

unsigned long UsageMonitor::getUptimePercentage() {
    unsigned long currentTime = millis();
    unsigned long totalTime = currentTime - uptime_start;
    
    if (totalTime == 0) return 100;
    
    unsigned long uptimeMs = totalTime - last_downtime;
    return (uptimeMs * 100) / totalTime;
}

float UsageMonitor::getRevenueGenerated() {
    float totalRevenue = 0.0;
    
    for (const auto& session : active_sessions) {
        if (session.is_paid) {
            totalRevenue += session.paid_amount / 1000000.0; // Convert microALGO to ALGO
        }
    }
    
    return totalRevenue;
}

void UsageMonitor::performCleanup() {
    unsigned long currentTime = millis();
    
    // Remove inactive sessions
    auto it = active_sessions.begin();
    while (it != active_sessions.end()) {
        if (currentTime - it->last_activity > session_timeout_ms) {
            Serial.println("Removing inactive client: " + it->mac_address);
            it = active_sessions.erase(it);
        } else {
            ++it;
        }
    }
    
    // Clean old packet logs
    auto packetIt = packet_log.begin();
    while (packetIt != packet_log.end()) {
        if (currentTime - packetIt->timestamp > session_timeout_ms * 2) {
            packetIt = packet_log.erase(packetIt);
        } else {
            ++packetIt;
        }
    }
    
    last_cleanup = currentTime;
}

void UsageMonitor::generateUsageReport() {
    unsigned long currentTime = millis();
    
    Serial.println("\n=== Usage Report ===");
    Serial.println("Active Sessions: " + String(active_sessions.size()));
    Serial.println("Total Bytes Served: " + String(total_bytes_served));
    Serial.println("Total Sessions: " + String(total_sessions));
    Serial.println("Uptime: " + String(getUptimePercentage()) + "%");
    Serial.println("Revenue: " + String(getRevenueGenerated()) + " ALGO");
    
    for (const auto& session : active_sessions) {
        Serial.println("Client " + session.mac_address + ":");
        Serial.println("  IP: " + session.ip_address);
        Serial.println("  Uploaded: " + String(session.bytes_uploaded) + " bytes");
        Serial.println("  Downloaded: " + String(session.bytes_downloaded) + " bytes");
        Serial.println("  Paid: " + String(session.is_paid ? "Yes" : "No"));
        Serial.println("  Payment: " + session.payment_tx_id);
    }
    Serial.println("===================\n");
    
    last_report = currentTime;
}

String UsageMonitor::getSessionsJSON() {
    DynamicJsonDocument doc(2048);
    JsonArray sessions = doc.createNestedArray("sessions");
    
    for (const auto& session : active_sessions) {
        JsonObject sessionObj = sessions.createNestedObject();
        sessionObj["mac_address"] = session.mac_address;
        sessionObj["ip_address"] = session.ip_address;
        sessionObj["connect_time"] = session.connect_time;
        sessionObj["bytes_uploaded"] = session.bytes_uploaded;
        sessionObj["bytes_downloaded"] = session.bytes_downloaded;
        sessionObj["is_paid"] = session.is_paid;
        sessionObj["payment_tx_id"] = session.payment_tx_id;
        sessionObj["paid_amount"] = session.paid_amount;
    }
    
    String result;
    serializeJson(doc, result);
    return result;
}

String UsageMonitor::getUsageStatsJSON() {
    DynamicJsonDocument doc(512);
    
    doc["total_bytes_served"] = total_bytes_served;
    doc["active_sessions"] = active_sessions.size();
    doc["total_sessions"] = total_sessions;
    doc["uptime_percentage"] = getUptimePercentage();
    doc["revenue_algo"] = getRevenueGenerated();
    doc["timestamp"] = millis();
    
    String result;
    serializeJson(doc, result);
    return result;
}

void UsageMonitor::setReportInterval(unsigned long intervalMs) {
    report_interval_ms = intervalMs;
}

void UsageMonitor::setSessionTimeout(unsigned long timeoutMs) {
    session_timeout_ms = timeoutMs;
}

#endif // USAGE_MONITOR_H