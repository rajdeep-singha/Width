class AlgorandHotspotSDK {
    constructor(appId, algodClient) {
        this.appId = appId;
        this.algodClient = algodClient;
        this.encoding = new TextEncoder();
    }

    // Initialize AlgoSigner connection
    static async initializeAlgoSigner() {
        if (typeof AlgoSigner === 'undefined') {
            throw new Error('AlgoSigner not installed');
        }
        
        await AlgoSigner.connect();
        return new AlgorandHotspotSDK(null, null); // App ID will be set later
    }

    // Set app ID after initialization
    setAppId(appId) {
        this.appId = appId;
    }

    // Make payment for internet access
    async makePayment(userAddress, operatorAddress, dataMB, pricePerMB) {
        const paymentAmount = Math.floor(dataMB * pricePerMB * 1000000); // Convert to microALGO
        
        try {
            // Get suggested parameters
            const suggestedParams = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: '/v2/transactions/params'
            });

            // Create payment transaction
            const paymentTxn = {
                from: userAddress,
                to: operatorAddress,
                fee: suggestedParams['min-fee'],
                type: 'pay',
                amount: paymentAmount,
                firstRound: suggestedParams['last-round'],
                lastRound: suggestedParams['last-round'] + 1000,
                genesisID: suggestedParams['genesis-id'],
                genesisHash: suggestedParams['genesis-hash'],
                note: this.encoding.encode(`DePIN-Hotspot-Payment-${dataMB}MB`)
            };

            // Create app call transaction
            const appCallTxn = {
                from: userAddress,
                fee: suggestedParams['min-fee'],
                type: 'appl',
                appIndex: this.appId,
                appOnComplete: 0, // NoOp
                appArgs: [
                    this.encoding.encode('make_payment'),
                    this.intToBytes(dataMB),
                    this.intToBytes(paymentAmount)
                ],
                firstRound: suggestedParams['last-round'],
                lastRound: suggestedParams['last-round'] + 1000,
                genesisID: suggestedParams['genesis-id'],
                genesisHash: suggestedParams['genesis-hash']
            };

            // Group transactions
            const groupedTxns = [{...paymentTxn}, {...appCallTxn}];
            
            // Sign transactions
            const signedTxns = await AlgoSigner.signTxn([
                {txn: paymentTxn},
                {txn: appCallTxn}
            ]);

            // Send grouped transaction
            const response = await AlgoSigner.send({
                ledger: 'TestNet',
                tx: signedTxns.map(txn => txn.blob)
            });

            return {
                success: true,
                txId: response.txId,
                paymentAmount: paymentAmount,
                dataMB: dataMB
            };

        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Report usage from ESP32 (operator only)
    async reportUsage(operatorAddress, dataServedMB, uptimePercentage) {
        try {
            const suggestedParams = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: '/v2/transactions/params'
            });

            const appCallTxn = {
                from: operatorAddress,
                fee: suggestedParams['min-fee'],
                type: 'appl',
                appIndex: this.appId,
                appOnComplete: 0,
                appArgs: [
                    this.encoding.encode('report_usage'),
                    this.intToBytes(dataServedMB),
                    this.intToBytes(uptimePercentage)
                ],
                firstRound: suggestedParams['last-round'],
                lastRound: suggestedParams['last-round'] + 1000,
                genesisID: suggestedParams['genesis-id'],
                genesisHash: suggestedParams['genesis-hash']
            };

            const signedTxn = await AlgoSigner.signTxn([{txn: appCallTxn}]);
            
            const response = await AlgoSigner.send({
                ledger: 'TestNet',
                tx: signedTxn[0].blob
            });

            return { success: true, txId: response.txId };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Get hotspot statistics
    async getHotspotStats() {
        try {
            const response = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: `/v2/applications/${this.appId}`
            });

            const globalState = response.params['global-state'];
            const stats = {};

            globalState.forEach(item => {
                const key = atob(item.key);
                let value;
                
                if (item.value.type === 1) { // byte slice
                    value = atob(item.value.bytes);
                } else { // uint
                    value = item.value.uint;
                }
                
                stats[key] = value;
            });

            return {
                success: true,
                stats: stats
            };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Verify payment transaction
    async verifyPayment(txId, expectedAmount, expectedReceiver) {
        try {
            const response = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: `/v2/transactions/${txId}`
            });

            const txn = response.transaction;
            
            if (txn.type === 'pay') {
                const isValid = (
                    txn['payment-transaction'].amount >= expectedAmount &&
                    txn['payment-transaction'].receiver === expectedReceiver
                );
                
                return { success: true, valid: isValid, transaction: txn };
            }

            return { success: false, error: 'Not a payment transaction' };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Claim rewards (operator only)
    async claimRewards(operatorAddress) {
        try {
            const suggestedParams = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: '/v2/transactions/params'
            });

            const appCallTxn = {
                from: operatorAddress,
                fee: suggestedParams['min-fee'],
                type: 'appl',
                appIndex: this.appId,
                appOnComplete: 0,
                appArgs: [this.encoding.encode('claim_rewards')],
                firstRound: suggestedParams['last-round'],
                lastRound: suggestedParams['last-round'] + 1000,
                genesisID: suggestedParams['genesis-id'],
                genesisHash: suggestedParams['genesis-hash']
            };

            const signedTxn = await AlgoSigner.signTxn([{txn: appCallTxn}]);
            
            const response = await AlgoSigner.send({
                ledger: 'TestNet',
                tx: signedTxn[0].blob
            });

            return { success: true, txId: response.txId };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Opt user into the app
    async optInUser(userAddress) {
        try {
            const suggestedParams = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: '/v2/transactions/params'
            });

            const optInTxn = {
                from: userAddress,
                fee: suggestedParams['min-fee'],
                type: 'appl',
                appIndex: this.appId,
                appOnComplete: 1, // OptIn
                firstRound: suggestedParams['last-round'],
                lastRound: suggestedParams['last-round'] + 1000,
                genesisID: suggestedParams['genesis-id'],
                genesisHash: suggestedParams['genesis-hash']
            };

            const signedTxn = await AlgoSigner.signTxn([{txn: optInTxn}]);
            
            const response = await AlgoSigner.send({
                ledger: 'TestNet',
                tx: signedTxn[0].blob
            });

            return { success: true, txId: response.txId };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Helper function to convert int to bytes
    intToBytes(num) {
        const arr = new Uint8Array(8);
        for (let i = 7; i >= 0; i--) {
            arr[i] = num & 0xff;
            num = num >> 8;
        }
        return arr;
    }

    // Get user's local state (session info)
    async getUserStats(userAddress) {
        try {
            const response = await AlgoSigner.algod({
                ledger: 'TestNet',
                path: `/v2/accounts/${userAddress}`
            });

            const appsLocalState = response['apps-local-state'];
            const appState = appsLocalState.find(app => app.id === this.appId);
            
            if (!appState) {
                return { success: false, error: 'User not opted into app' };
            }

            const localState = {};
            appState['key-value'].forEach(item => {
                const key = atob(item.key);
                const value = item.value.type === 1 ? atob(item.value.bytes) : item.value.uint;
                localState[key] = value;
            });

            return { success: true, stats: localState };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

// Export for use in different environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlgorandHotspotSDK;
} else if (typeof window !== 'undefined') {
    window.AlgorandHotspotSDK = AlgorandHotspotSDK;
}