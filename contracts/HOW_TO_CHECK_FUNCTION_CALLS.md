# 🔍 HOW TO CHECK THAT FUNCTIONS ARE CALLED

## 📋 QUICK REFERENCE

| Method | Local | Testnet | Best For |
|--------|-------|---------|----------|
| **Monitor Script** | ✅ | ✅ | Real-time monitoring |
| **Direct API** | ✅ | ✅ | Manual verification |
| **Goal CLI** | ✅ | ❌ | Local debugging |
| **Explorer** | ❌ | ✅ | Visual confirmation |

---

## 🚀 METHOD 1: FUNCTION CALL MONITOR (RECOMMENDED)

### **Check Specific Transaction:**
```bash
# Local
node function_call_monitor.js check OKPG5DPINQLXVGP5FEWTMAG6HAAYZT3J3K4HA3LQ3SKY4PCE42YQ

# Testnet  
node function_call_monitor.js check 35NMF7RRVRWZEEO3SX3467A3TTEY6DH7FPS6RW5ET3FR62W7XX4A --testnet
```

### **Check Current Contract State:**
```bash
# Local
node function_call_monitor.js state

# Testnet
node function_call_monitor.js state --testnet
```

### **Real-time Monitoring:**
```bash
# Monitor local contract every 5 seconds
node function_call_monitor.js monitor 5

# Monitor testnet contract every 10 seconds
node function_call_monitor.js monitor 10 --testnet
```

---

## 🌐 METHOD 2: DIRECT API CALLS

### **Check Transaction Details:**

**Local:**
```bash
curl -H "X-Algo-API-Token: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" \
     "http://localhost:4001/v2/transactions/TRANSACTION_ID"
```

**Testnet:**
```bash
curl "https://testnet-api.algonode.cloud/v2/transactions/TRANSACTION_ID"
```

### **Check Contract State:**

**Local:**
```bash
curl -H "X-Algo-API-Token: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" \
     "http://localhost:4001/v2/applications/1002"
```

**Testnet:**
```bash
curl "https://testnet-api.algonode.cloud/v2/applications/745668928"
```

---

## 🐳 METHOD 3: GOAL CLI (LOCAL ONLY)

### **Check Application Info:**
```bash
docker exec algorand-sandbox-algod goal app info --app-id 1002
```

### **Read Global State:**
```bash
docker exec algorand-sandbox-algod goal app read --app-id 1002 --global
```

### **Check Transaction:**
```bash
docker exec algorand-sandbox-algod goal clerk info -t TRANSACTION_ID
```

### **Account Local State:**
```bash
docker exec algorand-sandbox-algod goal app read --app-id 1002 --local --from ACCOUNT_ADDRESS
```

---

## 🔍 METHOD 4: TRANSACTION ANALYSIS

### **What to Look For in Transactions:**

1. **Transaction Type:** Must be `appl` (application call)
2. **Application ID:** Must match your contract (1002 local, 745668928 testnet)
3. **Function Name:** First argument decoded from base64
4. **Function Arguments:** Subsequent arguments (revenue, sessions, data)
5. **Accounts Array:** Which operator account was involved

### **Example Transaction Breakdown:**
```json
{
  "txn": {
    "type": "appl",           // ✅ Application call
    "apid": 1002,            // ✅ Correct App ID
    "apaa": [                // Application arguments
      "dHJhY2tfcmV2ZW51ZQ==", // ✅ "track_revenue" (base64)
      "AQAAAAAAB9AA",         // ✅ 125000 microALGO (base64)
      "AAAAAAAAAAE=",         // ✅ 7 sessions (base64)
      "AAAAAAAAABk="          // ✅ 1024 MB (base64)
    ],
    "apat": ["4GQOZVQ2BAQ..."] // ✅ Operator account
  }
}
```

---

## 📊 METHOD 5: STATE MONITORING

### **Before vs After Function Call:**

**Before track_revenue:**
```bash
total_ops: 1
total_rev: 0
```

**After track_revenue:**
```bash
total_ops: 1
total_rev: 125000  # ✅ Revenue increased!
```

---

## ⚡ REAL-TIME EXAMPLES

### **Example 1: Test track_revenue Function**

1. **Call the function:**
```bash
node test_local_functions.js
```

2. **Immediately check with monitor:**
```bash
node function_call_monitor.js check FXLPO6R74FE3ZLMH2STFDJGETALPFECLXHH7HMQBBM6GFUMD6JAA
```

3. **Expected output:**
```
🔍 ANALYZING TRANSACTION: FXLPO6R74FE3ZLMH2STFDJGETALPFECLXHH7HMQBBM6GFUMD6JAA
─────────────────────────────────────
✅ Confirmed in round: 5
📋 Transaction Type: appl
🎯 Application ID: 1002
✅ CORRECT CONTRACT CALLED!
🚀 FUNCTION CALLED: "track_revenue"
📋 Function Arguments:
   Arg 1: 125000 (125000 microALGO = 0.125 ALGO)
   Arg 2: 7 (7 microALGO = 0.000007 ALGO)
   Arg 3: 1024 (1024 microALGO = 0.001024 ALGO)
```

### **Example 2: Monitor ESP32 Calls**

When your ESP32 calls the contract, monitor in real-time:

```bash
node function_call_monitor.js monitor 3 --testnet
```

---

## 🎯 INTEGRATION WITH ESP32

### **ESP32 Function Call Verification:**

After ESP32 makes a transaction:

1. **Get transaction ID from ESP32 response**
2. **Check immediately:**
```cpp
// ESP32 code gets txId
Serial.println("Transaction: " + txId);

// Then on your computer:
// node function_call_monitor.js check [txId] --testnet
```

3. **Verify state changed:**
```bash
node function_call_monitor.js state --testnet
```

---

## 📈 MONITORING DASHBOARD SETUP

### **Create Continuous Monitoring:**

**Terminal 1 - Local State Monitor:**
```bash
watch -n 5 "node function_call_monitor.js state"
```

**Terminal 2 - Testnet State Monitor:**
```bash
watch -n 5 "node function_call_monitor.js state --testnet"
```

**Terminal 3 - Real-time Round Monitor:**
```bash
node function_call_monitor.js monitor 3
```

---

## ✅ VERIFICATION CHECKLIST

When checking if a function was called:

- [ ] **Transaction confirmed** (has confirmed-round)
- [ ] **Correct app ID** (1002 local / 745668928 testnet)
- [ ] **Transaction type = appl** (application call)
- [ ] **Function name decoded** from first argument
- [ ] **Arguments match expected** (revenue, sessions, data)
- [ ] **State changed** (total_rev increased)
- [ ] **Round number advanced** (new block created)

---

## 🚨 TROUBLESHOOTING

### **Function Not Called:**
- Check transaction ID is correct
- Verify network (local vs testnet)
- Ensure transaction confirmed
- Check if transaction failed

### **Wrong Function Called:**
- Verify app ID matches your contract
- Check function name spelling
- Confirm arguments are correct

### **State Not Updated:**
- Transaction may have failed
- Check error logs in transaction details
- Verify account permissions

---

## 🎉 SUMMARY

**Best verification workflow:**
1. **Make function call** (ESP32 or script)
2. **Get transaction ID** from response
3. **Use monitor script:** `node function_call_monitor.js check [txId]`
4. **Verify state changed:** `node function_call_monitor.js state`
5. **For continuous monitoring:** `node function_call_monitor.js monitor 10`

**Your function calls are fully traceable and verifiable! 🚀**