/**
 * ALGOFI DEPIN BANDWIDTH MARKETPLACE - SMART CONTRACT FUNCTIONS
 * App ID: 745668928
 * Creator: X5SUQUI4Y5FTHQ6WNEWD2L44SNEBGI2KCZJRG35KI7MZZ23LSZNJ7Q5HQQ
 */

const algosdk = require('algosdk');

// Contract configuration
const APP_ID = 745668928;
const algodClient = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '');

/**
 * AVAILABLE FUNCTIONS IN YOUR SMART CONTRACT
 * ==========================================
 */

console.log('📋 ALGOFI DEPIN SMART CONTRACT FUNCTIONS');
console.log('App ID: 745668928');
console.log('Network: Algorand Testnet');
console.log('═══════════════════════════════════════\n');

// FUNCTION 1: REGISTER OPERATOR
console.log('🔧 FUNCTION 1: register');
console.log('Purpose: Register a new ESP32 hotspot operator');
console.log('Caller: Contract owner/creator');
console.log('Parameters:');
console.log('  - ApplicationArgs[0]: "register" (string)');
console.log('  - Accounts[1]: Operator address to register');
console.log('Effects:');
console.log('  - Sets operator as active (op_active = 1)');
console.log('  - Initializes operator stats (revenue=0, sessions=0, data=0)');
console.log('  - Increments total_ops counter');
console.log('ESP32 Usage: Call when new device comes online\n');

// FUNCTION 2: TRACK REVENUE (PRIMARY)
console.log('💰 FUNCTION 2: track_revenue (PRIMARY FUNCTION)');
console.log('Purpose: Track revenue and usage for ESP32 hotspot');
console.log('Caller: Contract owner/creator');
console.log('Parameters:');
console.log('  - ApplicationArgs[0]: "track_revenue" (string)');
console.log('  - ApplicationArgs[1]: Revenue amount in microALGOs (uint64)');
console.log('  - ApplicationArgs[2]: Number of sessions (uint64)');
console.log('  - ApplicationArgs[3]: Data served in MB (uint64)');
console.log('  - Accounts[1]: Operator address');
console.log('Effects:');
console.log('  - Updates operator revenue, sessions, data served');
console.log('  - Updates global total revenue');
console.log('ESP32 Usage: Call when user pays for bandwidth\n');

// FUNCTION 3: OPT-IN
console.log('🔗 FUNCTION 3: Application Opt-In');
console.log('Purpose: Operator opts into the application');
console.log('Caller: ESP32 operator account');
console.log('Parameters: None (OnCompletion = OptIn)');
console.log('Effects: Enables operator to participate in contract');
console.log('ESP32 Usage: Required before registration\n');

// FUNCTION 4: CLOSE OUT
console.log('❌ FUNCTION 4: Application Close Out');
console.log('Purpose: Remove operator from application');
console.log('Caller: ESP32 operator account');
console.log('Parameters: None (OnCompletion = CloseOut)');
console.log('Effects: Removes operator local state');
console.log('ESP32 Usage: When shutting down hotspot permanently\n');

// ADMINISTRATIVE FUNCTIONS
console.log('👑 ADMINISTRATIVE FUNCTIONS (Owner Only):');
console.log('  - Update Application: Upgrade contract code');
console.log('  - Delete Application: Remove contract entirely');
console.log('  - Only callable by: X5SUQUI4Y5FTHQ6WNEWD2L44SNEBGI2KCZJRG35KI7MZZ23LSZNJ7Q5HQQ\n');

/**
 * EXAMPLE FUNCTION CALLS
 * ======================
 */

// Example 1: Register ESP32 Device
async function registerDevice(creatorAccount, deviceAddress) {
    const params = await algodClient.getTransactionParams().do();
    
    const txn = algosdk.makeApplicationNoOpTxnFromObject({
        from: creatorAccount.addr,
        appIndex: APP_ID,
        appArgs: [
            new Uint8Array(Buffer.from('register'))
        ],
        accounts: [deviceAddress],
        suggestedParams: params
    });
    
    return txn;
}

// Example 2: Track Revenue (PRIMARY FUNCTION)
async function trackRevenue(creatorAccount, deviceAddress, revenueAlgos, sessions, dataMB) {
    const params = await algodClient.getTransactionParams().do();
    const revenueMicroAlgos = Math.floor(revenueAlgos * 1000000); // Convert to microALGOs
    
    const txn = algosdk.makeApplicationNoOpTxnFromObject({
        from: creatorAccount.addr,
        appIndex: APP_ID,
        appArgs: [
            new Uint8Array(Buffer.from('track_revenue')),
            algosdk.encodeUint64(revenueMicroAlgos),
            algosdk.encodeUint64(sessions),
            algosdk.encodeUint64(dataMB)
        ],
        accounts: [deviceAddress],
        suggestedParams: params
    });
    
    return txn;
}

// Example 3: Device Opt-In
async function deviceOptIn(deviceAccount) {
    const params = await algodClient.getTransactionParams().do();
    
    const txn = algosdk.makeApplicationOptInTxnFromObject({
        from: deviceAccount.addr,
        appIndex: APP_ID,
        suggestedParams: params
    });
    
    return txn;
}

console.log('📊 STATE VARIABLES:');
console.log('Global State:');
console.log('  - total_ops: Total number of registered operators');
console.log('  - total_rev: Total revenue across all operators (microALGOs)');
console.log('  - owner: Contract creator address');
console.log('');
console.log('Local State (per operator):');
console.log('  - op_active: Whether operator is active (1=active, 0=inactive)');
console.log('  - op_rev: Total revenue for this operator (microALGOs)');
console.log('  - op_sessions: Total sessions served by this operator');
console.log('  - op_data: Total data served by this operator (MB)');

console.log('\n🎯 INTEGRATION WITH ESP32:');
console.log('1. ESP32 boots → Call deviceOptIn()');
console.log('2. Owner registers device → Call registerDevice()');
console.log('3. User pays for bandwidth → Call trackRevenue()');
console.log('4. Monitor state via contract verification script');

module.exports = {
    APP_ID,
    registerDevice,
    trackRevenue,
    deviceOptIn
};