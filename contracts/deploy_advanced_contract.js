/**
 * DEPLOY ADVANCED DEPIN CONTRACT WITH FUND LOCKING
 * Features: Staking, Escrow, Penalties, Automated Payouts
 */

const algosdk = require('algosdk');
const fs = require('fs');

class AdvancedDePINDeployer {
    constructor(network = 'testnet') {
        this.network = network;
        this.setupClient();
    }
    
    setupClient() {
        if (this.network === 'testnet') {
            this.algodClient = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '');
            this.networkName = 'Algorand Testnet';
        } else {
            this.algodClient = new algosdk.Algodv2(
                'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                'http://localhost',
                '4001'
            );
            this.networkName = 'Local Sandbox';
        }
    }
    
    getTealPrograms() {
        // Read compiled TEAL from file
        const tealContent = fs.readFileSync('advanced_contract_teal.txt', 'utf8');
        const sections = tealContent.split('=== ADVANCED DEPIN CLEAR STATE PROGRAM ===');
        
        let approvalProgram = sections[0]
            .replace('=== ADVANCED DEPIN APPROVAL PROGRAM ===', '')
            .trim();
        
        let clearProgram = sections[1] ? sections[1].trim() : '#pragma version 8\nint 1\nreturn';
        
        return { approvalProgram, clearProgram };
    }
    
    async deployAdvancedContract(creatorAccount) {
        console.log('🚀 DEPLOYING ADVANCED DEPIN CONTRACT');
        console.log('═══════════════════════════════════════');
        console.log(`🌐 Network: ${this.networkName}`);
        console.log(`👤 Creator: ${creatorAccount.addr}`);
        console.log('');
        console.log('🎯 ADVANCED FEATURES:');
        console.log('  ✅ Operator Staking (1 ALGO minimum)');
        console.log('  ✅ Escrow System for User Payments');
        console.log('  ✅ Automated Reward Distribution');
        console.log('  ✅ Reputation System (0-1000 score)');
        console.log('  ✅ Slashing for Bad Behavior');
        console.log('  ✅ Emergency Pause Mechanism');
        console.log('  ✅ Platform Fee (5%) Collection');
        console.log('');
        
        try {
            // Check balance
            const accountInfo = await this.algodClient.accountInformation(creatorAccount.addr).do();
            const balance = Number(accountInfo.amount) / 1000000;
            console.log(`💰 Creator Balance: ${balance} ALGOs`);
            
            if (balance < 0.5) {
                throw new Error('Insufficient balance. Need at least 0.5 ALGO for deployment');
            }
            
            // Get network parameters
            console.log('📡 Getting network parameters...');
            const params = await this.algodClient.getTransactionParams().do();
            
            // Get TEAL programs
            const { approvalProgram, clearProgram } = this.getTealPrograms();
            
            // Compile programs
            console.log('🔨 Compiling TEAL programs...');
            const approvalCompiled = await this.algodClient.compile(approvalProgram).do();
            const clearCompiled = await this.algodClient.compile(clearProgram).do();
            
            console.log(`✅ Approval: ${approvalCompiled.result.length} bytes`);
            console.log(`✅ Clear: ${clearCompiled.result.length} bytes`);
            
            // Create application
            console.log('\\n📝 Creating advanced application...');
            const appCreateTxn = algosdk.makeApplicationCreateTxnFromObject({
                from: creatorAccount.addr,
                suggestedParams: params,
                onComplete: algosdk.OnApplicationComplete.NoOpOC,
                approvalProgram: new Uint8Array(Buffer.from(approvalCompiled.result, 'base64')),
                clearProgram: new Uint8Array(Buffer.from(clearCompiled.result, 'base64')),
                numLocalInts: 12,       // Fixed: 12 ints + 4 bytes = 16 total (max limit)
                numLocalByteSlices: 4,  // Fixed: Within Algorand limits
                numGlobalInts: 8,       // Platform settings
                numGlobalByteSlices: 8  // Contract metadata
            });
            
            // Sign and submit
            console.log('✍️  Signing transaction...');
            const signedTxn = appCreateTxn.signTxn(creatorAccount.sk);
            
            console.log('📤 Submitting to network...');
            const { txId } = await this.algodClient.sendRawTransaction(signedTxn).do();
            console.log(`✅ Transaction: ${txId}`);
            
            // Wait for confirmation
            console.log('⏳ Waiting for confirmation...');
            await algosdk.waitForConfirmation(this.algodClient, txId, 20);
            
            const confirmedTxn = await this.algodClient.pendingTransactionInformation(txId).do();
            const appId = confirmedTxn['application-index'];
            
            console.log('\\n🎉 ADVANCED CONTRACT DEPLOYED!');
            console.log('═══════════════════════════════════════');
            console.log(`📋 App ID: ${appId}`);
            console.log(`🔗 Transaction: ${txId}`);
            console.log(`🌐 Network: ${this.networkName}`);
            console.log(`👤 Creator: ${creatorAccount.addr}`);
            
            if (this.network === 'testnet') {
                console.log(`🔍 Explorer: https://testnet.algoexplorer.io/application/${appId}`);
                console.log(`🔍 Transaction: https://testnet.algoexplorer.io/tx/${txId}`);
                console.log(`🔍 API: https://testnet-api.algonode.cloud/v2/applications/${appId}`);
            } else {
                console.log(`🔍 Local API: http://localhost:4001/v2/applications/${appId}`);
            }
            
            console.log('\\n🎯 AVAILABLE FUNCTIONS:');
            console.log('1️⃣  stake    - Operator stakes funds (min 1 ALGO)');
            console.log('2️⃣  escrow   - User creates payment escrow');
            console.log('3️⃣  complete - Complete service & release payment');
            console.log('4️⃣  slash    - Penalize bad operators (owner only)');
            console.log('5️⃣  withdraw - Operator withdraws available stake');
            console.log('6️⃣  refund   - User refunds failed escrow');
            console.log('7️⃣  pause    - Emergency pause (owner only)');
            
            // Save deployment info
            const deploymentInfo = {
                appId: appId,
                txId: txId,
                creator: creatorAccount.addr,
                network: this.network,
                endpoint: this.network === 'testnet' ? 'https://testnet-api.algonode.cloud' : 'http://localhost:4001',
                deployedAt: new Date().toISOString(),
                explorerUrl: this.network === 'testnet' 
                    ? `https://testnet.algoexplorer.io/application/${appId}`
                    : `http://localhost:4001/v2/applications/${appId}`,
                contractType: 'advanced-depin-fund-locking',
                features: [
                    'staking',
                    'escrow',
                    'slashing',
                    'reputation',
                    'automated-payouts',
                    'emergency-pause'
                ],
                minimumStake: '1000000 microALGO (1 ALGO)',
                platformFee: '5%',
                escrowTimeout: '3600 seconds (1 hour)'
            };
            
            const filename = `advanced-deployment-${this.network}.json`;
            fs.writeFileSync(filename, JSON.stringify(deploymentInfo, null, 2));
            console.log(`💾 Deployment info saved to ${filename}`);
            
            console.log('\\n🚀 READY FOR ADVANCED ESP32 INTEGRATION!');
            console.log('═══════════════════════════════════════');
            console.log('✅ Operators can stake funds for reputation');
            console.log('✅ Users get escrow protection for payments');  
            console.log('✅ Automatic penalties for bad service');
            console.log('✅ Platform collects 5% fee on transactions');
            console.log('✅ Emergency controls for contract owner');
            
            return {
                success: true,
                appId: appId,
                txId: txId,
                explorerUrl: deploymentInfo.explorerUrl,
                network: this.network
            };
            
        } catch (error) {
            console.error('\\n❌ ADVANCED DEPLOYMENT FAILED:');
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
}

async function main() {
    const args = process.argv.slice(2);
    const network = args.includes('--local') ? 'local' : 'testnet';
    
    console.log('🔥 ALGOFI DEPIN ADVANCED CONTRACT DEPLOYMENT');
    console.log('═══════════════════════════════════════════');
    
    const deployer = new AdvancedDePINDeployer(network);
    
    // Use existing funded account
    const creatorMnemonic = 'speed oak share juice enhance pyramid fat diamond change slim found surface upon bone possible business tide sweet staff emerge peasant valve whip able marriage';
    const creatorAccount = algosdk.mnemonicToSecretKey(creatorMnemonic);
    
    if (network === 'local') {
        // For local, use sandbox account
        const localMnemonic = 'island draw never kiss short task another burden essay tuition banana credit list pledge axis blood climb this coconut thank unfold diet want about neglect';
        const localAccount = algosdk.mnemonicToSecretKey(localMnemonic);
        
        console.log('🏠 Deploying to Local Sandbox...');
        const result = await deployer.deployAdvancedContract(localAccount);
        
        if (result.success) {
            console.log('\\n✅ Local deployment completed successfully!');
        }
    } else {
        console.log('🌐 Deploying to Testnet...');
        const result = await deployer.deployAdvancedContract(creatorAccount);
        
        if (result.success) {
            console.log('\\n✅ Testnet deployment completed successfully!');
        }
    }
}

// Export for use as module
module.exports = AdvancedDePINDeployer;

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}