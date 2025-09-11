/**
 * AlgoFi DePIN Bandwidth Marketplace - Local Deployment
 * Deploy the contract to local Algorand Sandbox
 */

const algosdk = require('algosdk');
const fs = require('fs');

class LocalAlgoDeployer {
    constructor() {
        // Local sandbox configuration
        this.algodClient = new algosdk.Algodv2(
            'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            'http://localhost:4001',
            ''
        );
    }

    /**
     * Get default sandbox account (pre-funded)
     */
    getDefaultAccount() {
        // Default sandbox account (always funded)
        const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art';
        return algosdk.mnemonicToSecretKey(mnemonic);
    }

    /**
     * Check if sandbox is running
     */
    async checkSandbox() {
        try {
            const status = await this.algodClient.status().do();
            console.log('✅ Sandbox is running');
            console.log(`📊 Round: ${status['last-round']}`);
            console.log(`📡 Genesis Hash: ${status['last-version']}`);
            return true;
        } catch (error) {
            console.log('❌ Sandbox connection error:', error.message);
            console.log('🔧 Make sure sandbox is running with: ./sandbox up dev');
            return false;
        }
    }

    /**
     * Get the TEAL programs
     */
    getTealPrograms() {
        // Our working PyTeal contract compiled to TEAL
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

        return { approvalProgram, clearProgram };
    }

    /**
     * Deploy contract to local sandbox
     */
    async deployContract() {
        console.log('🚀 Starting Local Deployment to Algorand Sandbox...\n');

        try {
            // Check if sandbox is running
            const isRunning = await this.checkSandbox();
            if (!isRunning) {
                throw new Error('Sandbox is not running. Please start it first.');
            }

            // Get default account
            const creatorAccount = this.getDefaultAccount();
            console.log(`👤 Using default account: ${creatorAccount.addr}`);

            // Check balance
            const accountInfo = await this.algodClient.accountInformation(creatorAccount.addr).do();
            const balance = Number(accountInfo.amount) / 1000000;
            console.log(`💰 Account Balance: ${balance} ALGOs`);

            if (balance < 0.1) {
                throw new Error('Insufficient balance for deployment');
            }

            // Get network parameters
            console.log('\n📡 Getting network parameters...');
            const params = await this.algodClient.getTransactionParams().do();
            console.log(`✅ Network: Local Sandbox`);
            console.log(`✅ Fee: ${params.fee} microAlgos`);

            // Get TEAL programs
            const { approvalProgram, clearProgram } = this.getTealPrograms();

            // Compile TEAL programs
            console.log('\n🔨 Compiling TEAL programs...');
            const approvalCompiled = await this.algodClient.compile(approvalProgram).do();
            const clearCompiled = await this.algodClient.compile(clearProgram).do();
            
            console.log(`✅ Approval program: ${approvalCompiled.result.length} bytes`);
            console.log(`✅ Clear program: ${clearCompiled.result.length} bytes`);

            // Create application transaction
            console.log('\n📝 Creating application transaction...');
            const appCreateTxn = algosdk.makeApplicationCreateTxnFromObject({
                from: creatorAccount.addr,
                suggestedParams: params,
                onComplete: algosdk.OnApplicationComplete.NoOpOC,
                approvalProgram: new Uint8Array(Buffer.from(approvalCompiled.result, 'base64')),
                clearProgram: new Uint8Array(Buffer.from(clearCompiled.result, 'base64')),
                numLocalInts: 25,        // Local state: 25 integers
                numLocalByteSlices: 15,  // Local state: 15 byte slices
                numGlobalInts: 20,       // Global state: 20 integers  
                numGlobalByteSlices: 10, // Global state: 10 byte slices
                appArgs: [],
                accounts: [],
                foreignApps: [],
                foreignAssets: []
            });

            // Sign transaction
            console.log('✍️  Signing transaction...');
            const signedTxn = appCreateTxn.signTxn(creatorAccount.sk);

            // Submit transaction
            console.log('📤 Submitting transaction to local network...');
            const { txId } = await this.algodClient.sendRawTransaction(signedTxn).do();
            console.log(`✅ Transaction submitted: ${txId}`);

            // Wait for confirmation
            console.log('⏳ Waiting for confirmation...');
            const confirmedTxn = await this.waitForConfirmation(txId);
            
            if (!confirmedTxn) {
                throw new Error('Transaction failed to confirm');
            }

            const appId = confirmedTxn['application-index'];
            
            console.log('\n🎉 CONTRACT DEPLOYED SUCCESSFULLY!');
            console.log('═══════════════════════════════════════');
            console.log(`📋 Application ID: ${appId}`);
            console.log(`🔗 Transaction ID: ${txId}`);
            console.log(`🌐 Network: Local Sandbox`);
            console.log(`👤 Creator: ${creatorAccount.addr}`);
            console.log(`🔌 Algod Endpoint: http://localhost:4001`);

            // Save deployment info
            const deploymentInfo = {
                appId: appId,
                txId: txId,
                creator: creatorAccount.addr,
                network: 'local',
                endpoint: 'http://localhost:4001',
                deployedAt: new Date().toISOString()
            };

            fs.writeFileSync('local-deployment-info.json', JSON.stringify(deploymentInfo, null, 2));
            console.log('💾 Local deployment info saved to local-deployment-info.json');

            return {
                success: true,
                appId: appId,
                txId: txId,
                creator: creatorAccount.addr
            };

        } catch (error) {
            console.error('\n❌ LOCAL DEPLOYMENT FAILED:');
            console.error('═══════════════════════════════════════');
            console.error(`Error: ${error.message}`);
            
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Wait for transaction confirmation
     */
    async waitForConfirmation(txId, timeout = 30) {
        let response = await this.algodClient.status().do();
        let lastround = response['last-round'];
        
        const startTime = Date.now();
        
        while (true) {
            try {
                const pendingInfo = await this.algodClient.pendingTransactionInformation(txId).do();
                
                if (pendingInfo['confirmed-round'] !== null && pendingInfo['confirmed-round'] > 0) {
                    console.log(`✅ Transaction confirmed in round ${pendingInfo['confirmed-round']}`);
                    return pendingInfo;
                }
                
                // Check timeout
                if (Date.now() - startTime > timeout * 1000) {
                    console.error('❌ Transaction confirmation timeout');
                    return null;
                }
                
                lastround++;
                await this.algodClient.statusAfterBlock(lastround).do();
                
            } catch (error) {
                throw error;
            }
        }
    }

    /**
     * Test the deployed contract
     */
    async testContract(appId) {
        console.log('\n🧪 TESTING DEPLOYED CONTRACT');
        console.log('═══════════════════════════════════════');
        
        try {
            const creatorAccount = this.getDefaultAccount();
            const operatorAccount = algosdk.generateAccount(); // Generate test operator
            
            console.log(`👤 Creator: ${creatorAccount.addr}`);
            console.log(`🎯 Operator: ${operatorAccount.addr}`);

            // Get network parameters
            const params = await this.algodClient.getTransactionParams().do();
            
            // 1. Fund operator account
            console.log('1️⃣ Funding operator account...');
            const fundTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
                from: creatorAccount.addr,
                to: operatorAccount.addr,
                amount: 1000000, // 1 ALGO
                suggestedParams: params
            });
            
            const signedFund = fundTxn.signTxn(creatorAccount.sk);
            const { txId: fundTxId } = await this.algodClient.sendRawTransaction(signedFund).do();
            await this.waitForConfirmation(fundTxId);
            console.log(`✅ Operator funded: ${fundTxId}`);

            // 2. Operator opts into application
            console.log('2️⃣ Operator opting into application...');
            const optInTxn = algosdk.makeApplicationOptInTxnFromObject({
                from: operatorAccount.addr,
                appIndex: appId,
                suggestedParams: params
            });
            
            const signedOptIn = optInTxn.signTxn(operatorAccount.sk);
            const { txId: optInTxId } = await this.algodClient.sendRawTransaction(signedOptIn).do();
            await this.waitForConfirmation(optInTxId);
            console.log(`✅ Operator opted in: ${optInTxId}`);

            // 3. Register the operator
            console.log('3️⃣ Registering operator...');
            const registerTxn = algosdk.makeApplicationNoOpTxnFromObject({
                from: creatorAccount.addr,
                appIndex: appId,
                appArgs: [
                    new Uint8Array(Buffer.from('register'))
                ],
                accounts: [operatorAccount.addr],
                suggestedParams: params
            });

            const signedRegister = registerTxn.signTxn(creatorAccount.sk);
            const { txId: registerTxId } = await this.algodClient.sendRawTransaction(signedRegister).do();
            await this.waitForConfirmation(registerTxId);
            console.log(`✅ Operator registered: ${registerTxId}`);

            // 4. Test track_revenue function (PRIMARY FUNCTION)
            console.log('4️⃣ Testing track_revenue function...');
            const trackRevenueTxn = algosdk.makeApplicationNoOpTxnFromObject({
                from: creatorAccount.addr,
                appIndex: appId,
                appArgs: [
                    new Uint8Array(Buffer.from('track_revenue')),
                    algosdk.encodeUint64(100000),   // 0.1 ALGO revenue
                    algosdk.encodeUint64(10),       // 10 sessions
                    algosdk.encodeUint64(2048)      // 2048 MB data served
                ],
                accounts: [operatorAccount.addr],
                suggestedParams: params
            });

            const signedTrackRevenue = trackRevenueTxn.signTxn(creatorAccount.sk);
            const { txId: trackRevenueTxId } = await this.algodClient.sendRawTransaction(signedTrackRevenue).do();
            await this.waitForConfirmation(trackRevenueTxId);
            
            console.log('\n✅ TRACK REVENUE FUNCTION SUCCESSFUL!');
            console.log('═══════════════════════════════════════');
            console.log(`📊 Revenue tracked: 0.1 ALGO`);
            console.log(`📊 Sessions: 10`);
            console.log(`📊 Data served: 2048 MB`);
            console.log(`🔗 Transaction: ${trackRevenueTxId}`);

            console.log('\n🎯 CONTRACT READY FOR ESP32 INTEGRATION!');
            console.log(`📋 Use App ID ${appId} in your ESP32 firmware`);
            console.log(`🔌 Local Algorand endpoint: http://localhost:4001`);

            return true;

        } catch (error) {
            console.error('❌ Contract testing failed:', error.message);
            return false;
        }
    }
}

// Main deployment function
async function main() {
    console.log('🏠 AlgoFi DePIN Bandwidth Marketplace - Local Deployment\n');

    const deployer = new LocalAlgoDeployer();
    
    // Deploy the contract
    const result = await deployer.deployContract();
    
    if (result.success) {
        console.log('\n🧪 Testing the deployed contract...');
        const testResult = await deployer.testContract(result.appId);
        
        if (testResult) {
            console.log('\n✅ LOCAL DEPLOYMENT AND TESTING COMPLETE!');
            console.log('\n📋 SUMMARY:');
            console.log('═══════════════════════════════════════');
            console.log(`App ID: ${result.appId}`);
            console.log(`Creator: ${result.creator}`);
            console.log(`Network: Local Sandbox`);
            console.log(`Endpoint: http://localhost:4001`);
            console.log('Primary Function: track_revenue');
            console.log('State Schema: 25 local ints, 15 local bytes, 20 global ints, 10 global bytes');
            
            console.log('\n🔗 INTEGRATION READY:');
            console.log('1. Use the App ID in your ESP32 firmware');
            console.log('2. Point to http://localhost:4001 for local testing');
            console.log('3. Call track_revenue when users pay for bandwidth');
        }
    }
}

// Export for use in other scripts
module.exports = LocalAlgoDeployer;

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}