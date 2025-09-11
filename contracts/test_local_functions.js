/**
 * TEST ALL 4 FUNCTIONS ON LOCAL DEPLOYMENT
 * Local App ID: 1002
 */

const algosdk = require('algosdk');
const fs = require('fs');

// Local deployment info
const LOCAL_APP_ID = 1002;
const algodClient = new algosdk.Algodv2(
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'http://localhost',
    '4001'
);

// Load creator account
const creatorMnemonic = 'island draw never kiss short task another burden essay tuition banana credit list pledge axis blood climb this coconut thank unfold diet want about neglect';
const creatorAccount = algosdk.mnemonicToSecretKey(creatorMnemonic);

console.log('🧪 TESTING ALL 4 FUNCTIONS - LOCAL DEPLOYMENT');
console.log('═══════════════════════════════════════════');
console.log(`📋 Local App ID: ${LOCAL_APP_ID}`);
console.log(`👤 Creator: ${creatorAccount.addr}`);
console.log(`🔌 Endpoint: http://localhost:4001`);

async function waitForConfirmation(txId, label) {
    console.log(`⏳ Waiting for ${label} confirmation...`);
    await algosdk.waitForConfirmation(algodClient, txId, 10);
    console.log(`✅ ${label} confirmed`);
    console.log(`🔗 Local Transaction: ${txId}`);
    return true;
}

async function testAllFunctionsLocal() {
    try {
        // Create and fund a test device account
        console.log('\\n💰 Creating test device account...');
        const deviceAccount = algosdk.generateAccount();
        console.log(`🎯 Test Device: ${deviceAccount.addr}`);
        
        // Fund the device account
        const params = await algodClient.getTransactionParams().do();
        const fundTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            from: creatorAccount.addr,
            to: deviceAccount.addr,
            amount: 1000000, // 1 ALGO
            suggestedParams: params
        });
        
        const signedFund = fundTxn.signTxn(creatorAccount.sk);
        const { txId: fundTxId } = await algodClient.sendRawTransaction(signedFund).do();
        await waitForConfirmation(fundTxId, 'FUNDING');
        
        const testResults = [];
        
        // ===== FUNCTION 1: OPT-IN =====
        console.log('\\n🔗 TESTING FUNCTION 1: OPT-IN');
        console.log('───────────────────────────────');
        
        const optInTxn = algosdk.makeApplicationOptInTxnFromObject({
            from: deviceAccount.addr,
            appIndex: LOCAL_APP_ID,
            suggestedParams: params
        });
        
        const signedOptIn = optInTxn.signTxn(deviceAccount.sk);
        const { txId: optInTxId } = await algodClient.sendRawTransaction(signedOptIn).do();
        await waitForConfirmation(optInTxId, 'OPT-IN');
        
        testResults.push({
            function: 'OPT-IN',
            txId: optInTxId,
            success: true,
            localUrl: `http://localhost:4001/v2/transactions/${optInTxId}`
        });
        
        // ===== FUNCTION 2: REGISTER =====
        console.log('\\n🔧 TESTING FUNCTION 2: REGISTER');
        console.log('─────────────────────────────────');
        
        const registerTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: LOCAL_APP_ID,
            appArgs: [
                new Uint8Array(Buffer.from('register'))
            ],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedRegister = registerTxn.signTxn(creatorAccount.sk);
        const { txId: registerTxId } = await algodClient.sendRawTransaction(signedRegister).do();
        await waitForConfirmation(registerTxId, 'REGISTER');
        
        testResults.push({
            function: 'REGISTER',
            txId: registerTxId,
            success: true,
            localUrl: `http://localhost:4001/v2/transactions/${registerTxId}`
        });
        
        // ===== FUNCTION 3: TRACK_REVENUE (PRIMARY) =====
        console.log('\\n💰 TESTING FUNCTION 3: TRACK_REVENUE (PRIMARY)');
        console.log('─────────────────────────────────────────────');
        
        const trackRevenueTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: LOCAL_APP_ID,
            appArgs: [
                new Uint8Array(Buffer.from('track_revenue')),
                algosdk.encodeUint64(125000),   // 0.125 ALGO revenue
                algosdk.encodeUint64(7),        // 7 sessions
                algosdk.encodeUint64(1024)      // 1024 MB data
            ],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedTrackRevenue = trackRevenueTxn.signTxn(creatorAccount.sk);
        const { txId: trackRevenueTxId } = await algodClient.sendRawTransaction(signedTrackRevenue).do();
        await waitForConfirmation(trackRevenueTxId, 'TRACK_REVENUE');
        
        testResults.push({
            function: 'TRACK_REVENUE',
            txId: trackRevenueTxId,
            success: true,
            localUrl: `http://localhost:4001/v2/transactions/${trackRevenueTxId}`,
            data: {
                revenue: '0.125 ALGO',
                sessions: 7,
                dataMB: 1024
            }
        });
        
        // ===== FUNCTION 4: CLOSE-OUT =====
        console.log('\\n❌ TESTING FUNCTION 4: CLOSE-OUT');
        console.log('──────────────────────────────────');
        
        const closeOutTxn = algosdk.makeApplicationCloseOutTxnFromObject({
            from: deviceAccount.addr,
            appIndex: LOCAL_APP_ID,
            suggestedParams: params
        });
        
        const signedCloseOut = closeOutTxn.signTxn(deviceAccount.sk);
        const { txId: closeOutTxId } = await algodClient.sendRawTransaction(signedCloseOut).do();
        await waitForConfirmation(closeOutTxId, 'CLOSE-OUT');
        
        testResults.push({
            function: 'CLOSE-OUT',
            txId: closeOutTxId,
            success: true,
            localUrl: `http://localhost:4001/v2/transactions/${closeOutTxId}`
        });
        
        // ===== LOCAL VERIFICATION SUMMARY =====
        console.log('\\n🎉 ALL LOCAL FUNCTIONS TESTED SUCCESSFULLY!');
        console.log('═══════════════════════════════════════════');
        
        testResults.forEach((result, index) => {
            console.log(`${index + 1}. ✅ ${result.function}`);
            console.log(`   Transaction ID: ${result.txId}`);
            console.log(`   Local API: ${result.localUrl}`);
            if (result.data) {
                console.log(`   Data: Revenue=${result.data.revenue}, Sessions=${result.data.sessions}, Data=${result.data.dataMB}MB`);
            }
            console.log('');
        });
        
        // Check final contract state
        console.log('📊 FINAL LOCAL CONTRACT STATE:');
        try {
            const appInfo = await algodClient.getApplicationByID(LOCAL_APP_ID).do();
            if (appInfo.params['global-state']) {
                appInfo.params['global-state'].forEach(item => {
                    const key = Buffer.from(item.key, 'base64').toString();
                    const value = item.value.type === 1 ? 
                        Buffer.from(item.value.bytes, 'base64').toString() : 
                        item.value.uint;
                    console.log(`  ${key}: ${value}`);
                });
            }
        } catch (e) {
            console.log(`⚠️  Could not read global state: ${e.message}`);
        }
        
        // Save test results
        const localTestReport = {
            timestamp: new Date().toISOString(),
            appId: LOCAL_APP_ID,
            network: 'local',
            endpoint: 'http://localhost:4001',
            testDevice: deviceAccount.addr,
            results: testResults,
            allFunctionsWorking: true
        };
        
        fs.writeFileSync('local-test-results.json', JSON.stringify(localTestReport, null, 2));
        console.log('💾 Local test results saved to local-test-results.json');
        
        console.log('\\n🚀 LOCAL DEPLOYMENT COMPLETE & TESTED!');
        console.log('✅ Contract deployed on local Algorand sandbox');
        console.log('✅ All 4 functions working perfectly');
        console.log('✅ Ready for ESP32 local integration testing');
        
        return testResults;
        
    } catch (error) {
        console.error('❌ Local function test failed:', error.message);
        return null;
    }
}

// Run the local tests
testAllFunctionsLocal();