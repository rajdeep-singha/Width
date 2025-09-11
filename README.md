# ESP32 DePIN Hotspot System

A decentralized physical infrastructure network (DePIN) that allows ESP32 devices to monetize internet connectivity using Algorand blockchain for payments and rewards.

## 🌟 Features

- **ESP32 WiFi Hotspot**: Create paid WiFi access points
- **Algorand Integration**: Smart contracts for payments and rewards
- **Captive Portal**: Web-based payment system with wallet integration
- **Usage Monitoring**: Real-time data tracking and analytics
- **Operator Dashboard**: Monitor earnings, uptime, and performance
- **Blockchain Rewards**: Automated reward distribution based on usage metrics

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   User Device   │───▶│   ESP32 Hotspot  │───▶│ Internet Access │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Captive Portal   │
                       │ (Payment Page)   │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Algorand Smart   │
                       │    Contract      │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Operator Rewards │
                       │   & Analytics    │
                       └──────────────────┘
```

## 🚀 Quick Start

### Prerequisites

1. **Hardware Requirements**:
   - ESP32-S3 development board (recommended)
   - MicroUSB cable
   - Stable internet connection (ethernet or WiFi uplink)

2. **Software Requirements**:
   - Arduino IDE 2.0+
   - ESP32 board package
   - Required Arduino libraries (see below)

3. **Blockchain Requirements**:
   - Algorand wallet (AlgoSigner or similar)
   - TestNet ALGO tokens for testing
   - Python 3.8+ for smart contract deployment

### Arduino Libraries

Install these libraries via Arduino IDE Library Manager:

```
- WiFi (built-in)
- WebServer (built-in)
- DNSServer (built-in)
- ArduinoJson (6.19.0+)
- HTTPClient (built-in)
- EEPROM (built-in)
```

## 📦 Installation

### 1. Clone Repository

```bash
git clone https://github.com/your-username/esp32-hotspot-depin.git
cd esp32-hotspot-depin
```

### 2. Deploy Smart Contract

```bash
cd algorand_contracts

# Install dependencies
pip install pyteal algosdk

# Configure your wallet mnemonic in deploy_contract.py
python deploy_contract.py

# Note the returned App ID for ESP32 configuration
```

### 3. Configure ESP32

1. Open `hotspot_firmware.ino` in Arduino IDE
2. Update configuration variables:
   ```cpp
   String operator_wallet = "YOUR_ALGORAND_ADDRESS";
   int app_id = YOUR_DEPLOYED_APP_ID;
   float price_per_mb = 0.001; // ALGO per MB
   ```

### 4. Upload Firmware

1. Connect ESP32 to computer
2. Select correct board and port in Arduino IDE
3. Compile and upload the firmware
4. Monitor serial output for startup messages

### 5. Configure Hotspot

1. Connect to ESP32's WiFi network: `DePIN-Hotspot`
2. Open browser and navigate to `192.168.4.1/config`
3. Enter your Algorand wallet address and pricing
4. Save configuration

## 🔧 Configuration

### ESP32 Settings

Access configuration at `http://192.168.4.1/config`:

- **Operator Wallet**: Your Algorand address for receiving payments
- **Price per MB**: Cost in ALGO for internet access
- **App ID**: Deployed smart contract application ID

### Smart Contract Parameters

The smart contract accepts these global parameters:
- `operator_wallet`: Hotspot operator's Algorand address
- `total_earnings`: Cumulative earnings in microALGO
- `total_data_served`: Total data served in MB
- `hotspot_reputation`: Performance score (0-100)
- `is_active`: Hotspot operational status

## 💰 Economics

### Payment Flow

1. **User Connection**: User connects to ESP32 WiFi
2. **Captive Portal**: Redirected to payment page
3. **Wallet Integration**: Connect AlgoSigner wallet
4. **Payment**: Send ALGO to operator's address
5. **Verification**: ESP32 verifies payment on-chain
6. **Access Granted**: Internet access for paid duration/data

### Pricing Model

- **Base Rate**: 0.001 ALGO per MB (configurable)
- **Package Deals**: 100MB for 0.1 ALGO (example)
- **House Fee**: 5% platform fee (optional)

### Reward System

Operators earn rewards based on:
- **Data Served**: Base reward per MB
- **Uptime**: Bonus for high availability (>95%)
- **Reputation**: Multiplier based on performance score

## 📊 Monitoring & Analytics

### Operator Dashboard

Access at `http://192.168.4.1` or via the web interface:

- **Real-time Stats**: Active sessions, data usage, earnings
- **Performance Metrics**: Uptime, reputation score, efficiency
- **Revenue Tracking**: Historical earnings, payment analytics
- **Network Status**: Connected clients, bandwidth utilization

### API Endpoints

The ESP32 exposes several API endpoints:

```
GET  /status           - Current hotspot statistics
GET  /config           - Configuration interface
POST /config           - Update configuration
POST /pay              - Process user payments
GET  /sessions         - Active user sessions
```

## 🔒 Security

### Payment Security

- **On-chain Verification**: All payments verified on Algorand blockchain
- **Transaction Validation**: Amount, sender, and receiver verification
- **Replay Protection**: Transaction ID tracking prevents reuse

### Network Security

- **Captive Portal**: Controlled internet access
- **Client Isolation**: Users can't see each other's traffic
- **Data Limits**: Automatic disconnection when limits exceeded

### Smart Contract Security

- **Access Control**: Only operator can report usage
- **Reentrancy Protection**: Safe state transitions
- **Input Validation**: Parameter bounds checking

## 🧪 Testing

### Local Testing

1. **Simulate Users**: Connect multiple devices to test concurrent access
2. **Payment Testing**: Use TestNet ALGO for payment verification
3. **Data Monitoring**: Verify usage tracking accuracy
4. **Uptime Testing**: Monitor performance over extended periods

### TestNet Deployment

1. Deploy smart contract on Algorand TestNet
2. Configure ESP32 with TestNet parameters
3. Use TestNet ALGO for all transactions
4. Monitor contract state via Algorand explorer

## 🚨 Troubleshooting

### Common Issues

**ESP32 Won't Connect to WiFi**
```
- Check WiFi credentials
- Verify signal strength
- Reset ESP32 and try again
```

**Payment Verification Fails**
```
- Ensure correct operator address
- Verify sufficient ALGO balance
- Check transaction confirmation
- Validate smart contract App ID
```

**Dashboard Shows Offline**
```
- Check internet connection
- Verify Algorand node accessibility
- Restart ESP32 device
- Check serial monitor for errors
```

### Debug Commands

Enable verbose logging by adding to setup():
```cpp
Serial.setDebugOutput(true);
```

Monitor logs via serial console at 115200 baud.

## 🔄 Updates & Maintenance

### Firmware Updates

1. Download latest firmware release
2. Update configuration parameters
3. Upload via Arduino IDE or OTA
4. Verify functionality after update

### Smart Contract Upgrades

1. Deploy new contract version
2. Update ESP32 App ID configuration
3. Migrate existing state if needed
4. Notify users of changes

## 📈 Scaling

### Multiple Hotspots

- Deploy identical firmware to multiple ESP32 devices
- Each hotspot needs unique operator address
- Centralized monitoring via shared dashboard
- Load balancing across hotspots

### Network Expansion

- Connect hotspots to form mesh network
- Implement routing between hotspots
- Share revenue between connected nodes
- Provide redundancy and coverage

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **GitHub Issues**: Report bugs and request features
- **Documentation**: Check wiki for detailed guides
- **Community**: Join our Discord for discussions
- **Email**: Contact support@depin-hotspot.com

## 🔗 Links

- [Algorand Developer Portal](https://developer.algorand.org/)
- [ESP32 Documentation](https://docs.espressif.com/projects/esp32/)
- [PyTeal Documentation](https://pyteal.readthedocs.io/)
- [AlgoSigner Wallet](https://www.purestake.com/technology/algosigner/)

---

**Built with ❤️ for the decentralized future**