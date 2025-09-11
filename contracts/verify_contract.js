/**
 * Contract Verification Script
 * Directly query contract state from Algorand testnet
 */

const algosdk = require('algosdk');

async function verifyContract() {
    console.log('🔍 VERIFYING CONTRACT STATE');
    console.log('═══════════════════════════');
    
    const algodClient = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '');
    const appId = 745668928;
    
    try {
        // Get application info
        console.log(`📋 App ID: ${appId}`);
        const appInfo = await algodClient.getApplicationByID(appId).do();
        
        console.log('\n📊 GLOBAL STATE:');
        if (appInfo.params['global-state']) {
            appInfo.params['global-state'].forEach(item => {
                const key = Buffer.from(item.key, 'base64').toString();
                const value = item.value.type === 1 ? 
                    Buffer.from(item.value.bytes, 'base64').toString() : 
                    item.value.uint;
                console.log(`  ${key}: ${value}`);
            });
        }
        
        console.log('\n✅ CONTRACT STATUS: ACTIVE');
        console.log(`👤 Creator: ${appInfo.params.creator}`);
        console.log(`🔨 Approval Program: ${appInfo.params['approval-program'].length} bytes`);
        console.log(`🧹 Clear Program: ${appInfo.params['clear-state-program'].length} bytes`);
        
        console.log('\n📊 STATE SCHEMA:');
        console.log(`Global: ${appInfo.params['global-state-schema']['num-uint']} ints, ${appInfo.params['global-state-schema']['num-byte-slice']} bytes`);
        console.log(`Local: ${appInfo.params['local-state-schema']['num-uint']} ints, ${appInfo.params['local-state-schema']['num-byte-slice']} bytes`);
        
        // Test a sample read
        console.log('\n🧪 TESTING CONTRACT READ:');
        const globalState = appInfo.params['global-state'];
        const totalOps = globalState.find(item => Buffer.from(item.key, 'base64').toString() === 'total_ops');
        const totalRev = globalState.find(item => Buffer.from(item.key, 'base64').toString() === 'total_rev');
        
        if (totalOps) console.log(`📈 Total Operations: ${totalOps.value.uint}`);
        if (totalRev) console.log(`💰 Total Revenue: ${totalRev.value.uint} microALGO (${totalRev.value.uint / 1000000} ALGO)`);
        
        return true;
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        return false;
    }
}

verifyContract();