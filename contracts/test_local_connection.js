/**
 * Test Local Algorand Connection
 */

const algosdk = require('algosdk');

async function testConnection() {
    console.log('🧪 TESTING LOCAL ALGORAND CONNECTION');
    console.log('═══════════════════════════════════');
    
    // Try multiple common configurations
    const configs = [
        {
            name: 'Standard Sandbox',
            token: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            url: 'http://localhost:4001',
            port: ''
        },
        {
            name: 'AlgoKit Sandbox',
            token: '',
            url: 'http://localhost:4001',
            port: ''
        },
        {
            name: 'Alternative Port',
            token: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            url: 'http://localhost:8080',
            port: ''
        }
    ];
    
    for (const config of configs) {
        console.log(`\\n🔧 Testing ${config.name}...`);
        console.log(`URL: ${config.url}`);
        console.log(`Token: ${config.token ? 'Set' : 'Empty'}`);
        
        try {
            const client = new algosdk.Algodv2(config.token, config.url, config.port);
            const status = await client.status().do();
            
            console.log('✅ CONNECTION SUCCESS!');
            console.log(`📊 Current Round: ${status['last-round']}`);
            console.log(`🆔 Genesis ID: ${status['genesis-id'] || 'N/A'}`);
            console.log(`📡 Network: ${status['network'] || 'Local'}`);
            
            // Test account
            const defaultMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art';
            const account = algosdk.mnemonicToSecretKey(defaultMnemonic);
            console.log(`👤 Default Account: ${account.addr}`);
            
            try {
                const accountInfo = await client.accountInformation(account.addr).do();
                const balance = Number(accountInfo.amount) / 1000000;
                console.log(`💰 Account Balance: ${balance} ALGOs`);
            } catch (e) {
                console.log(`⚠️  Could not get account info: ${e.message}`);
            }
            
            console.log('\\n🎯 READY FOR LOCAL DEPLOYMENT!');
            return { success: true, config };
            
        } catch (error) {
            console.log(`❌ Connection failed: ${error.message}`);
        }
    }
    
    console.log('\\n❌ NO WORKING CONNECTIONS FOUND');
    console.log('\\n🔧 TROUBLESHOOTING:');
    console.log('1. Make sure Algorand Sandbox is running');
    console.log('2. Try: docker ps | grep algorand');
    console.log('3. Check if ports 4001, 8080 are free');
    console.log('4. Start sandbox with: ./sandbox up dev');
    
    return { success: false };
}

testConnection();