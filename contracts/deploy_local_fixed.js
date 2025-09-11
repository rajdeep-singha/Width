/**
 * AlgoFi DePIN Local Deployment - Fixed Version
 */

const algosdk = require('algosdk');
const fs = require('fs');

async function deployLocal() {
    console.log('🏠 ALGOFI DEPIN - LOCAL DEPLOYMENT');
    console.log('═══════════════════════════════════');
    
    try {
        // Create algod client
        const algodClient = new algosdk.Algodv2(
            'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            'http://localhost',
            '4001'
        );
        
        console.log('🔗 Connecting to local sandbox...');
        
        // Test connection
        let status;
        try {
            status = await algodClient.status().do();
            console.log('✅ Connected to local Algorand sandbox');
            console.log(`📊 Current Round: ${status['last-round']}`);
        } catch (error) {
            throw new Error(`Cannot connect to sandbox: ${error.message}`);
        }
        
        // Use pre-funded sandbox account
        const sandboxMnemonic = 'island draw never kiss short task another burden essay tuition banana credit list pledge axis blood climb this coconut thank unfold diet want about neglect';
        const account = algosdk.mnemonicToSecretKey(sandboxMnemonic);
        console.log(`👤 Using sandbox account: ${account.addr}`);
        
        // Check balance
        const accountInfo = await algodClient.accountInformation(account.addr).do();
        const balance = Number(accountInfo.amount) / 1000000;
        console.log(`💰 Account balance: ${balance} ALGOs`);
        
        if (balance < 0.1) {
            throw new Error(`Insufficient balance: ${balance} ALGOs`);
        }
        
        // Get network parameters
        console.log('\\n📡 Getting transaction parameters...');
        const params = await algodClient.getTransactionParams().do();
        
        // TEAL Programs (same as testnet version)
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
        
        // Compile programs
        console.log('🔨 Compiling TEAL programs...');
        const approvalCompiled = await algodClient.compile(approvalProgram).do();
        const clearCompiled = await algodClient.compile(clearProgram).do();
        
        console.log(`✅ Approval: ${approvalCompiled.result.length} bytes`);
        console.log(`✅ Clear: ${clearCompiled.result.length} bytes`);
        
        // Create application
        console.log('\\n📝 Creating application...');
        const appCreateTxn = algosdk.makeApplicationCreateTxnFromObject({
            from: account.addr,
            suggestedParams: params,
            onComplete: algosdk.OnApplicationComplete.NoOpOC,
            approvalProgram: new Uint8Array(Buffer.from(approvalCompiled.result, 'base64')),
            clearProgram: new Uint8Array(Buffer.from(clearCompiled.result, 'base64')),
            numLocalInts: 8,
            numLocalByteSlices: 8,
            numGlobalInts: 8,
            numGlobalByteSlices: 8
        });
        
        // Sign and submit
        console.log('✍️  Signing transaction...');
        const signedTxn = appCreateTxn.signTxn(account.sk);
        
        console.log('📤 Submitting to local network...');
        const { txId } = await algodClient.sendRawTransaction(signedTxn).do();
        console.log(`✅ Transaction: ${txId}`);
        
        // Wait for confirmation
        console.log('⏳ Waiting for confirmation...');
        await algosdk.waitForConfirmation(algodClient, txId, 10);
        
        const confirmedTxn = await algodClient.pendingTransactionInformation(txId).do();
        const appId = confirmedTxn['application-index'];
        
        console.log('\\n🎉 LOCAL DEPLOYMENT SUCCESS!');
        console.log('═══════════════════════════════════');
        console.log(`📋 App ID: ${appId}`);
        console.log(`🔗 Transaction: ${txId}`);
        console.log(`🌐 Network: Local Sandbox`);
        console.log(`🔌 Endpoint: http://localhost:4001`);
        console.log(`👤 Creator: ${account.addr}`);
        
        // Save deployment info
        const deploymentInfo = {
            appId: appId,
            txId: txId,
            creator: account.addr,
            network: 'local',
            endpoint: 'http://localhost:4001',
            deployedAt: new Date().toISOString()
        };
        
        fs.writeFileSync('local-deployment.json', JSON.stringify(deploymentInfo, null, 2));
        console.log('💾 Local deployment info saved');
        
        return { success: true, appId, txId };
        
    } catch (error) {
        console.error('\\n❌ LOCAL DEPLOYMENT FAILED:');
        console.error(`Error: ${error.message}`);
        return { success: false, error: error.message };
    }
}

deployLocal();