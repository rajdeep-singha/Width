/**
 * Make a fresh function call to demonstrate monitoring
 */

const algosdk = require('algosdk');

async function makeTestCall() {
    console.log('🧪 MAKING FRESH TEST CALL FOR MONITORING DEMO');
    console.log('═══════════════════════════════════════════');
    
    // Local setup
    const algodClient = new algosdk.Algodv2(
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        'http://localhost',
        '4001'
    );
    
    const creatorMnemonic = 'island draw never kiss short task another burden essay tuition banana credit list pledge axis blood climb this coconut thank unfold diet want about neglect';
    const creatorAccount = algosdk.mnemonicToSecretKey(creatorMnemonic);
    
    // Create fresh device account
    const deviceAccount = algosdk.generateAccount();
    console.log(`🎯 Test Device: ${deviceAccount.addr}`);
    
    try {
        const params = await algodClient.getTransactionParams().do();
        
        // Fund device account
        console.log('💰 Funding device...');
        const fundTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            from: creatorAccount.addr,
            to: deviceAccount.addr,
            amount: 1000000,
            suggestedParams: params
        });
        
        const signedFund = fundTxn.signTxn(creatorAccount.sk);
        const { txId: fundTxId } = await algodClient.sendRawTransaction(signedFund).do();
        await algosdk.waitForConfirmation(algodClient, fundTxId, 10);
        console.log(`✅ Device funded: ${fundTxId}`);
        
        // Opt-in
        console.log('🔗 Device opting in...');
        const optInTxn = algosdk.makeApplicationOptInTxnFromObject({
            from: deviceAccount.addr,
            appIndex: 1002,
            suggestedParams: params
        });
        
        const signedOptIn = optInTxn.signTxn(deviceAccount.sk);
        const { txId: optInTxId } = await algodClient.sendRawTransaction(signedOptIn).do();
        await algosdk.waitForConfirmation(algodClient, optInTxId, 10);
        console.log(`✅ Opted in: ${optInTxId}`);
        
        // Register
        console.log('🔧 Registering device...');
        const registerTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: 1002,
            appArgs: [new Uint8Array(Buffer.from('register'))],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedRegister = registerTxn.signTxn(creatorAccount.sk);
        const { txId: registerTxId } = await algodClient.sendRawTransaction(signedRegister).do();
        await algosdk.waitForConfirmation(algodClient, registerTxId, 10);
        console.log(`✅ Registered: ${registerTxId}`);
        
        // Track revenue - FRESH TRANSACTION
        console.log('💰 Calling track_revenue function...');
        const trackRevenueTxn = algosdk.makeApplicationNoOpTxnFromObject({
            from: creatorAccount.addr,
            appIndex: 1002,
            appArgs: [
                new Uint8Array(Buffer.from('track_revenue')),
                algosdk.encodeUint64(200000),  // 0.2 ALGO
                algosdk.encodeUint64(15),      // 15 sessions
                algosdk.encodeUint64(2048)     // 2048 MB
            ],
            accounts: [deviceAccount.addr],
            suggestedParams: params
        });
        
        const signedTrackRevenue = trackRevenueTxn.signTxn(creatorAccount.sk);
        const { txId: trackRevenueTxId } = await algodClient.sendRawTransaction(signedTrackRevenue).do();
        await algosdk.waitForConfirmation(algodClient, trackRevenueTxId, 10);
        
        console.log('\\n🎉 FRESH TRACK_REVENUE CALL COMPLETE!');
        console.log('═══════════════════════════════════════');
        console.log(`💰 Revenue tracked: 0.2 ALGO`);
        console.log(`📊 Sessions: 15`);
        console.log(`📊 Data: 2048 MB`);
        console.log(`🔗 Transaction ID: ${trackRevenueTxId}`);
        console.log('');
        console.log('🔍 NOW TEST THESE COMMANDS:');
        console.log('────────────────────────────');
        console.log(`curl -H "X-Algo-API-Token: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" \\`);
        console.log(`     "http://localhost:4001/v2/transactions/${trackRevenueTxId}"`);
        console.log('');
        console.log('OR use monitor script:');
        console.log(`node function_call_monitor.js check ${trackRevenueTxId}`);
        console.log('');
        console.log('Check state:');
        console.log('node function_call_monitor.js state');
        
        return trackRevenueTxId;
        
    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
        return null;
    }
}

makeTestCall();