/**
 * FUNCTION CALL MONITORING SYSTEM
 * Monitor and verify smart contract function calls
 */

const algosdk = require('algosdk');

class FunctionCallMonitor {
    constructor(network = 'local') {
        this.network = network;
        this.setupClient();
        this.setupAppInfo();
    }
    
    setupClient() {
        if (this.network === 'local') {
            this.algodClient = new algosdk.Algodv2(
                'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                'http://localhost',
                '4001'
            );
            this.appId = 1002;
            this.networkName = 'Local Sandbox';
        } else {
            this.algodClient = new algosdk.Algodv2(
                '',
                'https://testnet-api.algonode.cloud',
                ''
            );
            this.appId = 745668928;
            this.networkName = 'Algorand Testnet';
        }
    }
    
    setupAppInfo() {
        console.log(`🔍 MONITORING ${this.networkName.toUpperCase()}`);
        console.log(`📋 App ID: ${this.appId}`);
        console.log(`🔌 Network: ${this.networkName}`);
        console.log('═══════════════════════════════════════\n');
    }
    
    /**
     * Check if a specific transaction called a function
     */
    async checkTransactionCall(txId) {
        console.log(`🔍 ANALYZING TRANSACTION: ${txId}`);
        console.log('─────────────────────────────────────');
        
        try {
            const txnInfo = await this.algodClient.pendingTransactionInformation(txId).do();
            
            if (!txnInfo['confirmed-round']) {
                console.log('❌ Transaction not confirmed yet');
                return null;
            }
            
            console.log(`✅ Confirmed in round: ${txnInfo['confirmed-round']}`);
            console.log(`📋 Transaction Type: ${txnInfo.txn.txn.type}`);
            
            // Check if it's an application call
            if (txnInfo.txn.txn.type === 'appl') {
                const appCall = txnInfo.txn.txn;
                
                console.log(`🎯 Application ID: ${appCall.apid}`);
                console.log(`🔧 On Completion: ${appCall.apat || 'NoOp'}`);
                
                if (appCall.apid === this.appId) {
                    console.log('✅ CORRECT CONTRACT CALLED!');
                    
                    // Decode function name
                    if (appCall.apaa && appCall.apaa.length > 0) {
                        const functionName = Buffer.from(appCall.apaa[0], 'base64').toString();
                        console.log(`🚀 FUNCTION CALLED: "${functionName}"`);
                        
                        // Decode other arguments
                        if (appCall.apaa.length > 1) {
                            console.log('📋 Function Arguments:');
                            for (let i = 1; i < appCall.apaa.length; i++) {
                                const argBuffer = Buffer.from(appCall.apaa[i], 'base64');
                                
                                // Try to decode as number (8 bytes = uint64)
                                if (argBuffer.length === 8) {
                                    const num = argBuffer.readBigUInt64BE();
                                    console.log(`   Arg ${i}: ${num} (${Number(num)} microALGO = ${Number(num)/1000000} ALGO)`);
                                } else {
                                    console.log(`   Arg ${i}: ${argBuffer.toString()} (string)`);
                                }
                            }
                        }
                        
                        // Check accounts array
                        if (appCall.apat) {
                            console.log('👥 Accounts involved:');
                            appCall.apat.forEach((acc, idx) => {
                                console.log(`   Account ${idx + 1}: ${acc}`);
                            });
                        }
                        
                        return {
                            success: true,
                            function: functionName,
                            round: txnInfo['confirmed-round'],
                            arguments: appCall.apaa?.slice(1) || []
                        };
                    } else {
                        console.log('🔧 Application call with no arguments (opt-in/close-out)');
                        return {
                            success: true,
                            function: 'opt-in/close-out',
                            round: txnInfo['confirmed-round']
                        };
                    }
                } else {
                    console.log(`❌ Wrong contract called (${appCall.apid} vs ${this.appId})`);
                }
            } else {
                console.log(`ℹ️  Not an application call (type: ${txnInfo.txn.txn.type})`);
            }
            
            return null;
            
        } catch (error) {
            console.error(`❌ Error checking transaction: ${error.message}`);
            return null;
        }
    }
    
    /**
     * Monitor contract state changes
     */
    async checkContractState() {
        console.log('📊 CURRENT CONTRACT STATE');
        console.log('─────────────────────────');
        
        try {
            const appInfo = await this.algodClient.getApplicationByID(this.appId).do();
            
            console.log(`✅ Contract exists and is active`);
            console.log(`👤 Creator: ${appInfo.params.creator}`);
            
            if (appInfo.params['global-state']) {
                console.log('\n🌐 Global State:');
                appInfo.params['global-state'].forEach(item => {
                    const key = Buffer.from(item.key, 'base64').toString();
                    const value = item.value.type === 1 ? 
                        Buffer.from(item.value.bytes, 'base64').toString() : 
                        item.value.uint;
                    
                    if (key === 'total_rev') {
                        console.log(`  💰 ${key}: ${value} microALGO (${value/1000000} ALGO)`);
                    } else {
                        console.log(`  📋 ${key}: ${value}`);
                    }
                });
            }
            
            return appInfo.params['global-state'];
            
        } catch (error) {
            console.error(`❌ Error reading state: ${error.message}`);
            return null;
        }
    }
    
    /**
     * Get recent transactions for the contract
     */
    async getRecentCalls(limit = 10) {
        console.log(`📜 RECENT FUNCTION CALLS (Last ${limit})`);
        console.log('─────────────────────────────────────');
        
        try {
            // This would work better with indexer, but we'll use a simple approach
            console.log('ℹ️  For detailed transaction history, use:');
            console.log(`   ${this.network === 'local' ? 
                'docker exec algorand-sandbox-algod goal app info --app-id ' + this.appId :
                'https://testnet-api.algonode.cloud/v2/applications/' + this.appId + '/transactions'
            }`);
            
        } catch (error) {
            console.error(`❌ Error getting recent calls: ${error.message}`);
        }
    }
    
    /**
     * Real-time monitoring (check every few seconds)
     */
    async startMonitoring(intervalSeconds = 10) {
        console.log(`🔄 STARTING REAL-TIME MONITORING`);
        console.log(`⏰ Checking every ${intervalSeconds} seconds`);
        console.log('Press Ctrl+C to stop\n');
        
        let lastRound = 0;
        
        setInterval(async () => {
            try {
                const status = await this.algodClient.status().do();
                const currentRound = status['last-round'];
                
                if (currentRound > lastRound) {
                    console.log(`🔄 Round ${currentRound} (${new Date().toLocaleTimeString()})`);
                    await this.checkContractState();
                    console.log('');
                    lastRound = currentRound;
                }
            } catch (error) {
                console.error(`⚠️  Monitoring error: ${error.message}`);
            }
        }, intervalSeconds * 1000);
    }
}

// Command line interface
async function main() {
    const args = process.argv.slice(2);
    const command = args[0];
    const network = args.includes('--testnet') ? 'testnet' : 'local';
    
    const monitor = new FunctionCallMonitor(network);
    
    switch (command) {
        case 'check':
            const txId = args[1];
            if (!txId) {
                console.log('❌ Usage: node function_call_monitor.js check <TRANSACTION_ID> [--testnet]');
                break;
            }
            await monitor.checkTransactionCall(txId);
            break;
            
        case 'state':
            await monitor.checkContractState();
            break;
            
        case 'monitor':
            const interval = parseInt(args[1]) || 10;
            await monitor.startMonitoring(interval);
            break;
            
        case 'recent':
            const limit = parseInt(args[1]) || 10;
            await monitor.getRecentCalls(limit);
            break;
            
        default:
            console.log('📖 FUNCTION CALL MONITOR USAGE:');
            console.log('═══════════════════════════════════');
            console.log('node function_call_monitor.js <command> [options]');
            console.log('');
            console.log('Commands:');
            console.log('  check <txId>     - Check if transaction called a function');
            console.log('  state           - Show current contract state');
            console.log('  monitor [sec]   - Real-time monitoring (default 10s)');
            console.log('  recent [limit]  - Show recent function calls');
            console.log('');
            console.log('Options:');
            console.log('  --testnet       - Use testnet (default: local)');
            console.log('');
            console.log('Examples:');
            console.log('  node function_call_monitor.js check TXID123...');
            console.log('  node function_call_monitor.js state --testnet');
            console.log('  node function_call_monitor.js monitor 5');
    }
}

// Export for use as module
module.exports = FunctionCallMonitor;

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}