/**
 * AlgoFi DePIN Bandwidth Marketplace - AlgoSDK JavaScript Deployment
 * Deploy the bandwidth marketplace smart contract to Algorand testnet
 */

const algosdk = require('algosdk');
const fs = require('fs');

class AlgoSDKDeployer {
    constructor(network = 'testnet') {
        this.network = network;
        this.setupAlgodClient();
    }

    setupAlgodClient() {
        if (this.network === 'mainnet') {
            this.algodClient = new algosdk.Algodv2(
                '',
                'https://mainnet-api.algonode.cloud',
                ''
            );
        } else if (this.network === 'testnet') {
            this.algodClient = new algosdk.Algodv2(
                '',
                'https://testnet-api.algonode.cloud', 
                ''
            );
        } else {
            // Local sandbox
            this.algodClient = new algosdk.Algodv2(
                'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                'http://localhost:4001',
                ''
            );
        }
    }

    /**
     * Generate a test account (replace with your actual account)
     */
    generateTestAccount() {
        const account = algosdk.generateAccount();
        console.log('🔑 Test Account Generated:');
        console.log(`Address: ${account.addr}`);
        console.log(`Mnemonic: ${algosdk.secretKeyToMnemonic(account.sk)}`);
        console.log('⚠️  Fund this account with ALGOs before deployment');
        return account;
    }

    /**
     * Load account from mnemonic
     */
    loadAccountFromMnemonic(mnemonic) {
        try {
            const account = algosdk.mnemonicToSecretKey(mnemonic);
            console.log(`✅ Account loaded: ${account.addr}`);
            return account;
        } catch (error) {
            console.error('❌ Error loading account:', error.message);
            throw error;
        }
    }

    /**
     * Check account balance
     */
    async checkBalance(account) {
        try {
            const accountInfo = await this.algodClient.accountInformation(account.addr).do();
            const balance = Number(accountInfo.amount) / 1000000; // Convert microAlgos to Algos
            console.log(`💰 Account Balance: ${balance} ALGOs`);
            
            if (balance < 0.1) {
                console.log('⚠️  Low balance! You need at least 0.1 ALGO for deployment');
                if (this.network === 'testnet') {
                    console.log('🚰 Get testnet ALGOs from: https://bank.testnet.algorand.network/');
                }
                return false;
            }
            return true;
        } catch (error) {
            console.error('❌ Error checking balance:', error.message);
            return false;
        }
    }

    /**
     * Get the TEAL approval and clear programs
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
     * Deploy the contract using AlgoSDK JavaScript
     */
    async deployContract(creatorAccount) {
        console.log('🚀 Starting AlgoSDK JavaScript Deployment...\n');

        try {
            // Check balance first
            const hasBalance = await this.checkBalance(creatorAccount);
            if (!hasBalance) {
                throw new Error('Insufficient balance for deployment');
            }

            // Get network parameters
            console.log('📡 Getting network parameters...');
            const params = await this.algodClient.getTransactionParams().do();
            console.log(`✅ Network: ${this.network}`);
            console.log(`✅ Fee: ${params.fee} microAlgos`);
            console.log(`✅ Genesis Hash: ${params.genesisHash}`);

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
            console.log('📤 Submitting transaction to network...');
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
            console.log(`🌐 Network: ${this.network}`);
            console.log(`👤 Creator: ${creatorAccount.addr}`);
            
            if (this.network === 'testnet') {
                console.log(`🔍 Explorer: https://testnet.algoexplorer.io/application/${appId}`);
                console.log(`🔍 Transaction: https://testnet.algoexplorer.io/tx/${txId}`);
            } else if (this.network === 'mainnet') {
                console.log(`🔍 Explorer: https://algoexplorer.io/application/${appId}`);
                console.log(`🔍 Transaction: https://algoexplorer.io/tx/${txId}`);
            }

            // Save deployment info
            const deploymentInfo = {
                appId: appId,
                txId: txId,
                creator: creatorAccount.addr,
                network: this.network,
                deployedAt: new Date().toISOString(),
                explorerUrl: this.network === 'testnet' 
                    ? `https://testnet.algoexplorer.io/application/${appId}`
                    : `https://algoexplorer.io/application/${appId}`
            };

            fs.writeFileSync('deployment-info.json', JSON.stringify(deploymentInfo, null, 2));
            console.log('💾 Deployment info saved to deployment-info.json');

            return {
                success: true,
                appId: appId,
                txId: txId,
                explorerUrl: deploymentInfo.explorerUrl
            };

        } catch (error) {
            console.error('\n❌ DEPLOYMENT FAILED:');
            console.error('═══════════════════════════════════════');
            console.error(`Error: ${error.message}`);
            
            if (error.response && error.response.body) {
                console.error(`Details: ${error.response.body.message}`);
            }
            
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Wait for transaction confirmation
     */
    async waitForConfirmation(txId, timeout = 10) {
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
                if (error.response && error.response.body && error.response.body.message.includes('not found')) {
                    // Transaction might still be pending
                    console.log('⏳ Still waiting for confirmation...');
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    continue;
                } else {
                    throw error;
                }
            }
        }
    }

    /**
     * Test the deployed contract by calling track_revenue function
     */
    async testContract(appId, operatorAccount, creatorAccount) {
        console.log('\n🧪 TESTING DEPLOYED CONTRACT');
        console.log('═══════════════════════════════════════');
        
        try {
            // First, operator needs to opt-in to the application
            console.log('1️⃣ Operator opting into application...');
            const params = await this.algodClient.getTransactionParams().do();
            
            const optInTxn = algosdk.makeApplicationOptInTxnFromObject({
                from: operatorAccount.addr,
                appIndex: appId,
                suggestedParams: params
            });
            
            const signedOptIn = optInTxn.signTxn(operatorAccount.sk);
            const { txId: optInTxId } = await this.algodClient.sendRawTransaction(signedOptIn).do();
            await this.waitForConfirmation(optInTxId);
            console.log(`✅ Operator opted in: ${optInTxId}`);

            // Register the operator
            console.log('2️⃣ Registering operator...');
            const registerTxn = algosdk.makeApplicationNoOpTxnFromObject({
                from: creatorAccount.addr,
                appIndex: appId,
                appArgs: [
                    new Uint8Array(Buffer.from('register')),
                    new Uint8Array(Buffer.from(operatorAccount.addr)),
                    algosdk.encodeUint64(1000000) // 1 ALGO stake
                ],
                accounts: [operatorAccount.addr],
                suggestedParams: params
            });

            const signedRegister = registerTxn.signTxn(creatorAccount.sk);
            const { txId: registerTxId } = await this.algodClient.sendRawTransaction(signedRegister).do();
            await this.waitForConfirmation(registerTxId);
            console.log(`✅ Operator registered: ${registerTxId}`);

            // Test track_revenue function (PRIMARY FUNCTION)
            console.log('3️⃣ Testing track_revenue function...');
            const trackRevenueTxn = algosdk.makeApplicationNoOpTxnFromObject({
                from: creatorAccount.addr,
                appIndex: appId,
                appArgs: [
                    new Uint8Array(Buffer.from('track_revenue')),
                    algosdk.encodeUint64(50000),   // 0.05 ALGO revenue
                    algosdk.encodeUint64(5),       // 5 sessions
                    algosdk.encodeUint64(1024)     // 1024 MB data served
                ],
                accounts: [operatorAccount.addr],
                suggestedParams: params
            });

            const signedTrackRevenue = trackRevenueTxn.signTxn(creatorAccount.sk);
            const { txId: trackRevenueTxId } = await this.algodClient.sendRawTransaction(signedTrackRevenue).do();
            await this.waitForConfirmation(trackRevenueTxId);
            
            console.log('✅ TRACK REVENUE FUNCTION SUCCESSFUL!');
            console.log(`📊 Revenue tracked: 0.05 ALGO`);
            console.log(`📊 Sessions: 5`);
            console.log(`📊 Data served: 1024 MB`);
            console.log(`🔗 Transaction: ${trackRevenueTxId}`);

            return true;

        } catch (error) {
            console.error('❌ Contract testing failed:', error.message);
            return false;
        }
    }
}

// Main deployment function
async function main() {
    console.log('🚀 AlgoFi DePIN Bandwidth Marketplace Deployment\n');
    console.log('Using AlgoSDK JavaScript Method\n');

    const deployer = new AlgoSDKDeployer('testnet');

    // Option 1: Generate new test account
    console.log('Choose deployment method:');
    console.log('1. Generate new test account (you will need to fund it)');
    console.log('2. Use existing account mnemonic\n');

    // For this demo, we'll generate a new account
    // In production, replace this with your funded account
    const creatorAccount = deployer.generateTestAccount();
    
    console.log('\n⚠️  IMPORTANT: Fund the above account with testnet ALGOs before continuing');
    console.log('🚰 Testnet faucet: https://bank.testnet.algorand.network/\n');
    
    // Uncomment below to continue with deployment
    // (you need to fund the account first)
    
    /*
    console.log('Proceeding with deployment in 10 seconds...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    const result = await deployer.deployContract(creatorAccount);
    
    if (result.success) {
        console.log('\n🧪 Testing the deployed contract...');
        const testAccount = deployer.generateTestAccount(); // Operator account
        await deployer.testContract(result.appId, testAccount, creatorAccount);
    }
    */
}

// Export for use in other scripts
module.exports = AlgoSDKDeployer;

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}