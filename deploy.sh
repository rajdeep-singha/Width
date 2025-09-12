#!/bin/bash

# ESP32 DePIN Hotspot Deployment Script
# This script helps deploy and configure the complete system

set -e  # Exit on any error

echo "🌐 ESP32 DePIN Hotspot Deployment Script"
echo "========================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PYTHON_ENV="venv"
ALGORAND_NETWORK="testnet"
PROJECT_DIR=$(pwd)

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check Python
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is required but not installed"
        exit 1
    fi
    
    # Check pip
    if ! command -v pip3 &> /dev/null; then
        print_error "pip3 is required but not installed"
        exit 1
    fi
    
    # Check Arduino CLI (optional)
    if command -v arduino-cli &> /dev/null; then
        print_success "Arduino CLI found"
    else
        print_warning "Arduino CLI not found - manual firmware upload required"
    fi
    
    print_success "Prerequisites check passed"
}

# Setup Python environment
setup_python_env() {
    print_status "Setting up Python environment..."
    
    if [ ! -d "$PYTHON_ENV" ]; then
        python3 -m venv $PYTHON_ENV
        print_success "Created Python virtual environment"
    else
        print_status "Python virtual environment already exists"
    fi
    
    source $PYTHON_ENV/bin/activate
    
    # Install requirements
    print_status "Installing Python dependencies..."
    pip install pyteal algosdk requests
    
    print_success "Python environment setup complete"
}

# Deploy smart contract
deploy_smart_contract() {
    print_status "Deploying Algorand smart contract..."
    
    source $PYTHON_ENV/bin/activate
    cd algorand_contracts
    
    # Check if wallet mnemonic is configured
    if grep -q "YOUR_25_WORD_MNEMONIC_PHRASE_HERE" deploy_contract.py; then
        print_error "Please configure your wallet mnemonic in deploy_contract.py"
        print_status "1. Get your 25-word mnemonic from your Algorand wallet"
        print_status "2. Replace 'YOUR_25_WORD_MNEMONIC_PHRASE_HERE' in deploy_contract.py"
        print_status "3. Run this script again"
        exit 1
    fi
    
    # Compile and deploy contract
    python hotspot_depin.py
    python deploy_contract.py
    
    if [ -f "deployed_app.json" ]; then
        APP_ID=$(python -c "import json; print(json.load(open('deployed_app.json'))['app_id'])")
        print_success "Smart contract deployed with App ID: $APP_ID"
        
        # Save app ID for ESP32 configuration
        echo $APP_ID > ../app_id.txt
    else
        print_error "Contract deployment failed"
        exit 1
    fi
    
    cd ..
}

# Configure ESP32 firmware
configure_esp32() {
    print_status "Configuring ESP32 firmware..."
    
    if [ ! -f "app_id.txt" ]; then
        print_error "App ID not found. Please deploy smart contract first."
        exit 1
    fi
    
    APP_ID=$(cat app_id.txt)
    
    # Get operator wallet address
    if [ -f "algorand_contracts/deployed_app.json" ]; then
        OPERATOR_ADDRESS=$(python -c "import json; print(json.load(open('algorand_contracts/deployed_app.json'))['creator_address'])")
    else
        print_warning "Could not auto-detect operator address"
        read -p "Enter your Algorand wallet address: " OPERATOR_ADDRESS
    fi
    
    # Get pricing configuration
    read -p "Enter price per MB in ALGO (default: 0.001): " PRICE_PER_MB
    PRICE_PER_MB=${PRICE_PER_MB:-0.001}
    
    # Update firmware configuration
    print_status "Updating firmware configuration..."
    
    # Create configuration file
    cat > esp32_config.h << EOF
// Auto-generated ESP32 configuration
#ifndef ESP32_CONFIG_H
#define ESP32_CONFIG_H

#define OPERATOR_WALLET "$OPERATOR_ADDRESS"
#define APP_ID $APP_ID
#define PRICE_PER_MB $PRICE_PER_MB
#define ALGOD_URL "https://testnet-api.algonode.cloud"
#define ALGOD_TOKEN ""

#endif // ESP32_CONFIG_H
EOF
    
    print_success "ESP32 configuration updated"
    print_status "Operator Address: $OPERATOR_ADDRESS"
    print_status "App ID: $APP_ID"
    print_status "Price per MB: $PRICE_PER_MB ALGO"
}

# Setup web interface
setup_web_interface() {
    print_status "Setting up web interface..."
    
    cd web_interface
    
    # Update configuration in JavaScript files
    if [ -f "../app_id.txt" ]; then
        APP_ID=$(cat ../app_id.txt)
        
        # Update operator dashboard with app ID
        sed -i.bak "s/app_id_placeholder/$APP_ID/g" operator_dashboard.html
        rm -f operator_dashboard.html.bak
        
        print_success "Web interface configured with App ID: $APP_ID"
    fi
    
    cd ..
}

# Generate deployment summary
generate_summary() {
    print_status "Generating deployment summary..."
    
    APP_ID=$(cat app_id.txt 2>/dev/null || echo "Not deployed")
    
    cat > DEPLOYMENT_SUMMARY.md << EOF
# Deployment Summary

## Smart Contract
- **App ID**: $APP_ID
- **Network**: Algorand TestNet
- **Contract Address**: $(python -c "import json; print(json.load(open('algorand_contracts/deployed_app.json'))['app_address'])" 2>/dev/null || echo "Unknown")

## ESP32 Configuration
- **Operator Address**: $(python -c "import json; print(json.load(open('algorand_contracts/deployed_app.json'))['creator_address'])" 2>/dev/null || echo "Unknown")
- **Price per MB**: $PRICE_PER_MB ALGO
- **Network**: DePIN-Hotspot

## Next Steps
1. Upload firmware to ESP32 device
2. Connect to DePIN-Hotspot WiFi network  
3. Configure operator settings at http://192.168.4.1/config
4. Test payment flow with TestNet ALGO
5. Monitor performance via operator dashboard

## Important Files
- \`hotspot_firmware.ino\` - ESP32 firmware
- \`algorand_contracts/deployed_app.json\` - Contract deployment info
- \`web_interface/operator_dashboard.html\` - Monitoring dashboard
- \`esp32_config.h\` - Auto-generated configuration

## Testing
- Use Algorand TestNet for all transactions
- Get TestNet ALGO from [TestNet Dispenser](https://testnet.algoexplorer.io/dispenser)
- Monitor transactions on [TestNet Explorer](https://testnet.algoexplorer.io/)

Generated on: $(date)
EOF
    
    print_success "Deployment summary saved to DEPLOYMENT_SUMMARY.md"
}

# Upload firmware (if Arduino CLI is available)
upload_firmware() {
    if command -v arduino-cli &> /dev/null; then
        print_status "Arduino CLI detected. Attempting firmware upload..."
        
        # List available ports
        print_status "Available serial ports:"
        arduino-cli board list
        
        read -p "Enter the port for your ESP32 (e.g., /dev/ttyUSB0): " SERIAL_PORT
        read -p "Enter the FQBN for your ESP32 (e.g., esp32:esp32:esp32s3): " FQBN
        
        if [ ! -z "$SERIAL_PORT" ] && [ ! -z "$FQBN" ]; then
            print_status "Compiling and uploading firmware..."
            arduino-cli compile --fqbn $FQBN hotspot_firmware.ino
            arduino-cli upload -p $SERIAL_PORT --fqbn $FQBN hotspot_firmware.ino
            
            print_success "Firmware uploaded successfully!"
        else
            print_warning "Skipping firmware upload - please upload manually via Arduino IDE"
        fi
    else
        print_warning "Arduino CLI not found - please upload firmware manually via Arduino IDE"
    fi
}

# Main deployment flow
main() {
    echo
    print_status "Starting ESP32 DePIN Hotspot deployment..."
    echo
    
    check_prerequisites
    setup_python_env
    
    echo
    print_status "Ready to deploy smart contract to Algorand $ALGORAND_NETWORK"
    read -p "Continue? (y/N): " continue_deploy
    
    if [[ $continue_deploy =~ ^[Yy]$ ]]; then
        deploy_smart_contract
        configure_esp32
        setup_web_interface
        generate_summary
        
        echo
        print_success "🎉 Deployment completed successfully!"
        echo
        print_status "Next steps:"
        echo "1. Upload firmware to your ESP32 device"
        echo "2. Power on the ESP32 and connect to 'DePIN-Hotspot' WiFi"
        echo "3. Configure your settings at http://192.168.4.1/config"
        echo "4. Test with TestNet ALGO tokens"
        echo
        
        read -p "Upload firmware now? (y/N): " upload_now
        if [[ $upload_now =~ ^[Yy]$ ]]; then
            upload_firmware
        fi
        
    else
        print_status "Deployment cancelled by user"
        exit 0
    fi
}

# Run main function
main "$@"