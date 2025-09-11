# AlgoFi DePIN Bandwidth Marketplace - Contract Deployment

## 🚀 Quick Start

### Method 1: Generate New Account
```bash
node deploy_algosdk.js
```
- Generates a new account for you
- Fund it with testnet ALGOs from https://bank.testnet.algorand.network/
- Uncomment deployment code to proceed

### Method 2: Use Existing Account  
```bash
# Edit deploy_with_mnemonic.js and add your mnemonic
node deploy_with_mnemonic.js
```

## 📋 Contract Features

✅ **Primary Function: `track_revenue`**
- Updates operator revenue statistics
- Tracks session count and data served  
- Updates global network revenue totals
- Validates operator is registered and active

✅ **Additional Functions:**
- `register` - Register new operator
- Operator state management
- Owner-only admin controls

## 🎯 Contract State Schema

- **Global State:** 20 ints, 10 bytes
- **Local State:** 25 ints, 15 bytes

## 📊 Usage in Your ESP32

After deployment, use the returned App ID in your ESP32 firmware:

```javascript
// In your ESP32 payment processing
const appId = 123456789; // Your deployed contract ID
const operatorAddress = "YOUR_ESP32_OPERATOR_ADDRESS";

// Call track_revenue when user pays
await callTrackRevenue(appId, operatorAddress, revenueAmount, sessionCount, dataServedMB);
```

## 🔗 Testnet Explorer

After deployment, view your contract at:
- **Application:** https://testnet.algoexplorer.io/application/{APP_ID}
- **Transactions:** https://testnet.algoexplorer.io/tx/{TX_ID}

## ⚠️ Important Notes

1. **Fund Your Account:** Get testnet ALGOs from the faucet
2. **Save App ID:** You'll need this for your ESP32 integration
3. **Operator Registration:** Each ESP32 needs to register as an operator
4. **Primary Function:** Only use `track_revenue` as requested

## 📁 Generated Files

- `deployment-info.json` - Contains App ID and deployment details
- `package.json` - NPM dependencies (algosdk)

## 🎉 Next Steps

1. ✅ Deploy contract using methods above
2. ✅ Get your App ID from deployment output  
3. ✅ Integrate App ID into ESP32 firmware
4. ✅ Test revenue tracking functionality