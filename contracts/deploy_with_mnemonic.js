/**
 * Deploy with existing funded account
 * Replace MNEMONIC with your funded testnet account mnemonic
 */

const AlgoSDKDeployer = require('./deploy_algosdk.js');

async function deployWithFundedAccount() {
    console.log('🚀 AlgoFi DePIN Bandwidth Marketplace Deployment');
    console.log('Using funded testnet account\n');

    const deployer = new AlgoSDKDeployer('testnet');

    // Use the fresh generated account with valid mnemonic
    const MNEMONIC = 'speed oak share juice enhance pyramid fat diamond change slim found surface upon bone possible business tide sweet staff emerge peasant valve whip able marriage';
    
    console.log('Using fresh account: X5SUQUI4Y5FTHQ6WNEWD2L44SNEBGI2KCZJRG35KI7MZZ23LSZNJ7Q5HQQ');

    try {
        // Load account from mnemonic
        const creatorAccount = deployer.loadAccountFromMnemonic(MNEMONIC);
        
        // Check balance
        const hasBalance = await deployer.checkBalance(creatorAccount);
        if (!hasBalance) {
            console.log('❌ Insufficient balance for deployment');
            console.log('🚰 Get more testnet ALGOs from: https://bank.testnet.algorand.network/');
            process.exit(1);
        }

        // Deploy the contract
        console.log('\n🚀 Starting deployment...\n');
        const result = await deployer.deployContract(creatorAccount);
        
        if (result.success) {
            console.log('\n🎉 DEPLOYMENT COMPLETE!');
            console.log(`📋 Your contract is live at App ID: ${result.appId}`);
            console.log(`🔍 View on explorer: ${result.explorerUrl}`);
            
            // Test the contract
            console.log('\n🧪 Testing deployed contract...');
            const testOperator = deployer.generateTestAccount();
            const testResult = await deployer.testContract(result.appId, testOperator, creatorAccount);
            
            if (testResult) {
                console.log('\n✅ CONTRACT FULLY TESTED AND WORKING!');
                console.log('\n📋 DEPLOYMENT SUMMARY:');
                console.log('═══════════════════════════════════════');
                console.log(`App ID: ${result.appId}`);
                console.log(`Creator: ${creatorAccount.addr}`);
                console.log(`Network: testnet`);
                console.log(`Primary Function: track_revenue`);
                console.log('State Schema: 25 local ints, 15 local bytes, 20 global ints, 10 global bytes');
                console.log(`Explorer: ${result.explorerUrl}`);
                
                console.log('\n🎯 NEXT STEPS FOR YOUR ESP32:');
                console.log('1. Use App ID in your ESP32 firmware');
                console.log('2. Call track_revenue function when users pay');
                console.log('3. Monitor revenue on Algorand explorer');
            }
            
        } else {
            console.log('❌ Deployment failed:', result.error);
        }
        
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

deployWithFundedAccount().catch(console.error);