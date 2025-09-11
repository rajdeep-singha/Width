/**
 * AlgoFi DePIN Bandwidth Marketplace - WORKING Deployment
 */

const algosdk = require('algosdk');
const fs = require('fs');

async function deployContract() {
    console.log('🚀 AlgoFi DePIN Bandwidth Marketplace Deployment');
    console.log('═══════════════════════════════════════');

    // Setup
    const algodClient = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '');
    const mnemonic = 'speed oak share juice enhance pyramid fat diamond change slim found surface upon bone possible business tide sweet staff emerge peasant valve whip able marriage';
    const account = algosdk.mnemonicToSecretKey(mnemonic);
    
    console.log(`👤 Creator: ${account.addr.toString()}`);

    try {
        // Check balance
        const accountInfo = await algodClient.accountInformation(account.addr).do();
        const balance = Number(accountInfo.amount) / 1000000;
        console.log(`💰 Balance: ${balance} ALGOs`);

        if (balance < 0.1) {
            throw new Error('Insufficient balance');
        }

        // Get network parameters
        console.log('\n📡 Getting network parameters...');
        const params = await algodClient.getTransactionParams().do();
        console.log('✅ Network: testnet');

        // Our working contract TEAL
        const approvalProgram = `#pragma version 8
txn ApplicationID
int 0
==
bnz main_l20
txn OnCompletion
int NoOp
==
bnz main_l13
txn OnCompletion
int OptIn
==
bnz main_l12
txn OnCompletion
int CloseOut
==
bnz main_l11
txn OnCompletion
int UpdateApplication
==
bnz main_l10
txn OnCompletion
int DeleteApplication
==
bnz main_l9
int 1
bnz main_l8
err
main_l8:
int 0
b main_l21
main_l9:
txn Sender
byte "owner"
app_global_get
==
b main_l21
main_l10:
txn Sender
byte "owner"
app_global_get
==
b main_l21
main_l11:
int 1
b main_l21
main_l12:
int 1
b main_l21
main_l13:
txna ApplicationArgs 0
byte "register"
==
bnz main_l19
txna ApplicationArgs 0
byte "track_revenue"
==
bnz main_l18
int 1
bnz main_l17
err
main_l17:
int 0
b main_l21
main_l18:
txna Accounts 1
byte "op_active"
app_local_get
int 1
==
assert
txna Accounts 1
byte "op_rev"
txna Accounts 1
byte "op_rev"
app_local_get
txna ApplicationArgs 1
btoi
+
app_local_put
txna Accounts 1
byte "op_sessions"
txna Accounts 1
byte "op_sessions"
app_local_get
txna ApplicationArgs 2
btoi
+
app_local_put
txna Accounts 1
byte "op_data"
txna Accounts 1
byte "op_data"
app_local_get
txna ApplicationArgs 3
btoi
+
app_local_put
byte "total_rev"
byte "total_rev"
app_global_get
txna ApplicationArgs 1
btoi
+
app_global_put
int 1
b main_l21
main_l19:
txna Accounts 1
byte "op_active"
int 1
app_local_put
txna Accounts 1
byte "op_rev"
int 0
app_local_put
txna Accounts 1
byte "op_sessions"
int 0
app_local_put
txna Accounts 1
byte "op_data"
int 0
app_local_put
byte "total_ops"
byte "total_ops"
app_global_get
int 1
+
app_global_put
int 1
b main_l21
main_l20:
byte "owner"
txn Sender
app_global_put
byte "total_ops"
int 0
app_global_put
byte "total_rev"
int 0
app_global_put
int 1
main_l21:
return`;

        const clearProgram = `#pragma version 8
int 1
return`;

        // Compile TEAL programs
        console.log('\n🔨 Compiling TEAL programs...');
        const approvalCompiled = await algodClient.compile(approvalProgram).do();
        const clearCompiled = await algodClient.compile(clearProgram).do();
        
        console.log(`✅ Approval program: ${approvalCompiled.result.length} bytes`);
        console.log(`✅ Clear program: ${clearCompiled.result.length} bytes`);

        // Create application transaction
        console.log('\n📝 Creating application...');
        const fromAddress = algosdk.encodeAddress(account.addr.publicKey);
        console.log(`📍 Using address: ${fromAddress}`);
        
        const appCreateTxn = algosdk.makeApplicationCreateTxnFromObject({
            from: fromAddress,
            suggestedParams: params,
            onComplete: algosdk.OnApplicationComplete.NoOpOC,
            approvalProgram: new Uint8Array(Buffer.from(approvalCompiled.result, 'base64')),
            clearProgram: new Uint8Array(Buffer.from(clearCompiled.result, 'base64')),
            numLocalInts: 25,        // Local state: 25 integers
            numLocalByteSlices: 15,  // Local state: 15 byte slices
            numGlobalInts: 20,       // Global state: 20 integers  
            numGlobalByteSlices: 10  // Global state: 10 byte slices
        });

        // Sign transaction
        console.log('✍️  Signing transaction...');
        const signedTxn = appCreateTxn.signTxn(account.sk);

        // Submit transaction
        console.log('📤 Submitting to network...');
        const { txId } = await algodClient.sendRawTransaction(signedTxn).do();
        console.log(`✅ Transaction submitted: ${txId}`);

        // Wait for confirmation
        console.log('⏳ Waiting for confirmation...');
        let confirmedTxn = null;
        
        for (let i = 0; i < 20; i++) {
            try {
                const pendingInfo = await algodClient.pendingTransactionInformation(txId).do();
                if (pendingInfo['confirmed-round'] && pendingInfo['confirmed-round'] > 0) {
                    confirmedTxn = pendingInfo;
                    console.log(`✅ Confirmed in round ${pendingInfo['confirmed-round']}`);
                    break;
                }
                console.log(`⏳ Round ${i + 1}...`);
                await new Promise(resolve => setTimeout(resolve, 2000));
            } catch (e) {
                console.log(`⏳ Still waiting... (${i + 1})`);
            }
        }

        if (!confirmedTxn) {
            throw new Error('Transaction failed to confirm');
        }

        const appId = confirmedTxn['application-index'];
        
        console.log('\n🎉 CONTRACT DEPLOYED SUCCESSFULLY!');
        console.log('═══════════════════════════════════════');
        console.log(`📋 Application ID: ${appId}`);
        console.log(`🔗 Transaction ID: ${txId}`);
        console.log(`🌐 Network: Testnet`);
        console.log(`👤 Creator: ${creatorAddress}`);
        console.log(`🔍 Explorer: https://testnet.algoexplorer.io/application/${appId}`);
        console.log(`🔍 Transaction: https://testnet.algoexplorer.io/tx/${txId}`);

        // Save deployment info
        const deploymentInfo = {
            appId: appId,
            txId: txId,
            creator: creatorAddress,
            network: 'testnet',
            deployedAt: new Date().toISOString(),
            explorerUrl: `https://testnet.algoexplorer.io/application/${appId}`,
            primaryFunction: 'track_revenue'
        };

        fs.writeFileSync('deployment-info.json', JSON.stringify(deploymentInfo, null, 2));
        console.log('💾 Deployment info saved to deployment-info.json');

        console.log('\n🎯 READY FOR ESP32 INTEGRATION!');
        console.log('═══════════════════════════════════════');
        console.log(`📋 Use App ID: ${appId}`);
        console.log('🎯 Primary Function: track_revenue');
        console.log('🔌 Testnet Endpoint: https://testnet-api.algonode.cloud');
        console.log('📊 State Schema: 25 local ints, 15 local bytes, 20 global ints, 10 global bytes');

        return { success: true, appId: appId, txId: txId };

    } catch (error) {
        console.error('\n❌ DEPLOYMENT FAILED:');
        console.error('═══════════════════════════════════════');
        console.error(`Error: ${error.message}`);
        return { success: false, error: error.message };
    }
}

// Deploy
deployContract();