/**
 * TEST ALL 4 SMART CONTRACT FUNCTIONS
 * App ID: 745668928
 */

const algosdk = require('algosdk');
const fs = require('fs');

const APP_ID = 745668928;
const algodClient = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '');

// Load creator account
const creatorMnemonic = 'speed oak share juice enhance pyramid fat diamond change slim found surface upon bone possible business tide sweet staff emerge peasant valve whip able marriage';
const creatorAccount = algosdk.mnemonicToSecretKey(creatorMnemonic);

// Create new test device account
const deviceAccount = algosdk.generateAccount();

console.log('🚀 TESTING ALL 4 SMART CONTRACT FUNCTIONS');
console.log('═══════════════════════════════════════');
console.log(`📋 App ID: ${APP_ID}`);
console.log(`👤 Creator: ${creatorAccount.addr}`);
console.log(`🎯 Test Device: ${deviceAccount.addr}`);
console.log(`📱 Device Mnemonic: ${algosdk.secretKeyToMnemonic(deviceAccount.sk)}`);
console.log('');

async function waitForConfirmation(txId, label) {
    console.log(`⏳ Waiting for ${label} confirmation...`);
    
    for (let i = 0; i < 20; i++) {
        try {
            const pendingInfo = await algodClient.pendingTransactionInformation(txId).do();
            if (pendingInfo['confirmed-round'] && pendingInfo['confirmed-round'] > 0) {
                console.log(`✅ ${label} confirmed in round ${pendingInfo['confirmed-round']}`);
                console.log(`🔗 Transaction: ${txId}`);
                console.log(`🔍 Verify at: https://testnet-api.algonode.cloud/v2/transactions/${txId}`);
                return pendingInfo;
            }
            await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (e) {
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
    throw new Error(`${label} failed to confirm`);
}

async function testAllFunctions() {
    const testResults = [];
    
    try {
        // Get network parameters
        const params = await algodClient.getTransactionParams().do();
        
        console.log('💰 Funding test device account...');
        // Fund the device account first
        const fundTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            from: creatorAccount.addr,
            to: deviceAccount.addr,
            amount: 1000000, // 1 ALGO
            suggestedParams: params
        });
        
        const signedFund = fundTxn.signTxn(creatorAccount.sk);
        const { txId: fundTxId } = await algodClient.sendRawTransaction(signedFund).do();
        await waitForConfirmation(fundTxId, 'Funding');
        
        // ===== FUNCTION 1: OPT-IN =====
        console.log('\\n🔗 TESTING FUNCTION 1: OPT-IN');
        console.log('───────────────────────────────');
        
        const optInTxn = algosdk.makeApplicationOptInTxnFromObject({
            from: deviceAccount.addr,
            appIndex: APP_ID,
            suggestedParams: params
        });
        
        const signedOptIn = optInTxn.signTxn(deviceAccount.sk);
        const { txId: optInTxId } = await algodClient.sendRawTransaction(signedOptIn).do();
        const optInResult = await waitForConfirmation(optInTxId, 'OPT-IN');
        
        testResults.push({
            function: 'OPT-IN',
            txId: optInTxId,
            success: true,
            verifyUrl: `https://testnet-api.algonode.cloud/v2/transactions/${optInTxId}`
        });
        
        // ===== FUNCTION 2: REGISTER =====
        console.log('\\n🔧 TESTING FUNCTION 2: REGISTER');
        console.log('─────────────────────────────────');
        
        const registerTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: APP_ID,
            appArgs: [
                new Uint8Array(Buffer.from('register'))
            ],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedRegister = registerTxn.signTxn(creatorAccount.sk);
        const { txId: registerTxId } = await algodClient.sendRawTransaction(signedRegister).do();
        const registerResult = await waitForConfirmation(registerTxId, 'REGISTER');
        
        testResults.push({
            function: 'REGISTER',
            txId: registerTxId,
            success: true,
            verifyUrl: `https://testnet-api.algonode.cloud/v2/transactions/${registerTxId}`
        });
        
        // ===== FUNCTION 3: TRACK_REVENUE (PRIMARY) =====
        console.log('\\n💰 TESTING FUNCTION 3: TRACK_REVENUE (PRIMARY)');
        console.log('─────────────────────────────────────────────');
        
        const trackRevenueTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: APP_ID,
            appArgs: [
                new Uint8Array(Buffer.from('track_revenue')),
                algosdk.encodeUint64(75000),    // 0.075 ALGO revenue
                algosdk.encodeUint64(3),        // 3 sessions
                algosdk.encodeUint64(512)       // 512 MB data
            ],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedTrackRevenue = trackRevenueTxn.signTxn(creatorAccount.sk);
        const { txId: trackRevenueTxId } = await algodClient.sendRawTransaction(signedTrackRevenue).do();
        const trackRevenueResult = await waitForConfirmation(trackRevenueTxId, 'TRACK_REVENUE');
        
        testResults.push({
            function: 'TRACK_REVENUE',
            txId: trackRevenueTxId,
            success: true,
            verifyUrl: `https://testnet-api.algonode.cloud/v2/transactions/${trackRevenueTxId}`,
            data: {
                revenue: '0.075 ALGO',
                sessions: 3,
                dataMB: 512
            }
        });
        
        // ===== FUNCTION 4: CLOSE-OUT =====
        console.log('\\n❌ TESTING FUNCTION 4: CLOSE-OUT');
        console.log('──────────────────────────────────');
        
        const closeOutTxn = algosdk.makeApplicationCloseOutTxnFromObject({
            from: deviceAccount.addr,
            appIndex: APP_ID,
            suggestedParams: params
        });
        
        const signedCloseOut = closeOutTxn.signTxn(deviceAccount.sk);
        const { txId: closeOutTxId } = await algodClient.sendRawTransaction(signedCloseOut).do();
        const closeOutResult = await waitForConfirmation(closeOutTxId, 'CLOSE-OUT');
        
        testResults.push({
            function: 'CLOSE-OUT',
            txId: closeOutTxId,
            success: true,
            verifyUrl: `https://testnet-api.algonode.cloud/v2/transactions/${closeOutTxId}`
        });
        
        // ===== VERIFICATION SUMMARY =====
        console.log('\\n🎉 ALL 4 FUNCTIONS TESTED SUCCESSFULLY!');
        console.log('═══════════════════════════════════════');
        
        testResults.forEach((result, index) => {
            console.log(`${index + 1}. ✅ ${result.function}`);
            console.log(`   Transaction ID: ${result.txId}`);
            console.log(`   Verify: ${result.verifyUrl}`);
            if (result.data) {
                console.log(`   Data: Revenue=${result.data.revenue}, Sessions=${result.data.sessions}, Data=${result.data.dataMB}MB`);
            }
            console.log('');
        });
        
        // Check final contract state
        console.log('📊 FINAL CONTRACT STATE:');
        const appInfo = await algodClient.getApplicationByID(APP_ID).do();
        if (appInfo.params['global-state']) {
            appInfo.params['global-state'].forEach(item => {
                const key = Buffer.from(item.key, 'base64').toString();
                const value = item.value.type === 1 ? 
                    Buffer.from(item.value.bytes, 'base64').toString() : 
                    item.value.uint;
                console.log(`  ${key}: ${value}`);
            });
        }
        
        // Save test results
        const testReport = {
            timestamp: new Date().toISOString(),
            appId: APP_ID,
            testDevice: deviceAccount.addr,
            results: testResults,
            allFunctionsWorking: true
        };
        
        fs.writeFileSync('function_test_results.json', JSON.stringify(testReport, null, 2));
        console.log('💾 Test results saved to function_test_results.json');
        
        return testResults;
        
    } catch (error) {
        console.error('❌ Function test failed:', error.message);
        return null;
    }
}

// Run the tests
testAllFunctions();