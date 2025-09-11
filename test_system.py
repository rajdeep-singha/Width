#!/usr/bin/env python3
"""
ESP32 DePIN Hotspot System Test Script

This script tests various components of the DePIN hotspot system:
- Smart contract compilation
- Web interface functionality
- Configuration validation
- Basic integration tests
"""

import json
import os
import sys
import time
from pathlib import Path

# Colors for terminal output
class Colors:
    RED = '\033[91m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    PURPLE = '\033[95m'
    CYAN = '\033[96m'
    WHITE = '\033[97m'
    BOLD = '\033[1m'
    UNDERLINE = '\033[4m'
    END = '\033[0m'

def print_test(message):
    print(f"{Colors.BLUE}[TEST]{Colors.END} {message}")

def print_success(message):
    print(f"{Colors.GREEN}[PASS]{Colors.END} {message}")

def print_failure(message):
    print(f"{Colors.RED}[FAIL]{Colors.END} {message}")

def print_warning(message):
    print(f"{Colors.YELLOW}[WARN]{Colors.END} {message}")

def print_info(message):
    print(f"{Colors.CYAN}[INFO]{Colors.END} {message}")

class DePINHotspotTester:
    def __init__(self):
        self.project_root = Path(__file__).parent
        self.test_results = {
            'passed': 0,
            'failed': 0,
            'warnings': 0
        }
    
    def test_project_structure(self):
        """Test that all required files exist"""
        print_test("Testing project structure...")
        
        required_files = [
            'hotspot_firmware.ino',
            'algorand_contracts/hotspot_depin.py',
            'algorand_contracts/deploy_contract.py',
            'web_interface/algorand_sdk.js',
            'web_interface/operator_dashboard.html',
            'esp32_libs/blockchain_client.h',
            'esp32_libs/usage_monitor.h',
            'README.md',
            'requirements.txt',
            'deploy.sh'
        ]
        
        missing_files = []
        for file_path in required_files:
            full_path = self.project_root / file_path
            if not full_path.exists():
                missing_files.append(file_path)
        
        if missing_files:
            print_failure(f"Missing files: {', '.join(missing_files)}")
            self.test_results['failed'] += 1
            return False
        else:
            print_success("All required files present")
            self.test_results['passed'] += 1
            return True
    
    def test_smart_contract_compilation(self):
        """Test smart contract compilation"""
        print_test("Testing smart contract compilation...")
        
        try:
            # Check if PyTeal is importable
            import pyteal
            
            # Try to import and compile the smart contract
            sys.path.append(str(self.project_root / 'algorand_contracts'))
            from hotspot_depin import approval_program, clear_state_program
            
            # Compile programs
            approval_teal = pyteal.compileTeal(approval_program(), pyteal.Mode.Application, version=8)
            clear_state_teal = pyteal.compileTeal(clear_state_program(), pyteal.Mode.Application, version=8)
            
            if len(approval_teal) > 0 and len(clear_state_teal) > 0:
                print_success("Smart contract compilation successful")
                self.test_results['passed'] += 1
                return True
            else:
                print_failure("Smart contract compilation produced empty output")
                self.test_results['failed'] += 1
                return False
                
        except ImportError as e:
            print_warning(f"PyTeal not installed: {e}")
            self.test_results['warnings'] += 1
            return False
        except Exception as e:
            print_failure(f"Smart contract compilation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def test_web_interface_files(self):
        """Test web interface file integrity"""
        print_test("Testing web interface files...")
        
        try:
            # Check operator dashboard
            dashboard_path = self.project_root / 'web_interface' / 'operator_dashboard.html'
            with open(dashboard_path, 'r') as f:
                dashboard_content = f.read()
            
            required_elements = [
                'AlgorandHotspotSDK',
                'connectWallet',
                'earnings-chart',
                'DePIN Hotspot'
            ]
            
            missing_elements = []
            for element in required_elements:
                if element not in dashboard_content:
                    missing_elements.append(element)
            
            if missing_elements:
                print_failure(f"Dashboard missing elements: {', '.join(missing_elements)}")
                self.test_results['failed'] += 1
                return False
            
            # Check SDK file
            sdk_path = self.project_root / 'web_interface' / 'algorand_sdk.js'
            with open(sdk_path, 'r') as f:
                sdk_content = f.read()
            
            if 'AlgorandHotspotSDK' not in sdk_content:
                print_failure("SDK class not found in algorand_sdk.js")
                self.test_results['failed'] += 1
                return False
            
            print_success("Web interface files validated")
            self.test_results['passed'] += 1
            return True
            
        except Exception as e:
            print_failure(f"Web interface validation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def test_esp32_firmware_structure(self):
        """Test ESP32 firmware code structure"""
        print_test("Testing ESP32 firmware structure...")
        
        try:
            firmware_path = self.project_root / 'hotspot_firmware.ino'
            with open(firmware_path, 'r') as f:
                firmware_content = f.read()
            
            required_functions = [
                'setup()',
                'loop()',
                'handlePaymentPage()',
                'handlePayment()',
                'handleStatusCheck()',
                'reportToBlockchain()',
                'grantInternetAccess('
            ]
            
            missing_functions = []
            for func in required_functions:
                if func not in firmware_content:
                    missing_functions.append(func)
            
            if missing_functions:
                print_failure(f"Firmware missing functions: {', '.join(missing_functions)}")
                self.test_results['failed'] += 1
                return False
            
            # Check includes
            required_includes = [
                '#include <WiFi.h>',
                '#include <WebServer.h>',
                '#include <ArduinoJson.h>',
                '#include "esp32_libs/blockchain_client.h"',
                '#include "esp32_libs/usage_monitor.h"'
            ]
            
            missing_includes = []
            for include in required_includes:
                if include not in firmware_content:
                    missing_includes.append(include)
            
            if missing_includes:
                print_failure(f"Firmware missing includes: {', '.join(missing_includes)}")
                self.test_results['failed'] += 1
                return False
            
            print_success("ESP32 firmware structure validated")
            self.test_results['passed'] += 1
            return True
            
        except Exception as e:
            print_failure(f"Firmware validation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def test_configuration_files(self):
        """Test configuration file validity"""
        print_test("Testing configuration files...")
        
        try:
            # Test requirements.txt
            req_path = self.project_root / 'requirements.txt'
            with open(req_path, 'r') as f:
                requirements = f.read()
            
            required_packages = ['py-algorand-sdk', 'pyteal', 'requests']
            missing_packages = []
            
            for package in required_packages:
                if package not in requirements:
                    missing_packages.append(package)
            
            if missing_packages:
                print_failure(f"Missing required packages: {', '.join(missing_packages)}")
                self.test_results['failed'] += 1
                return False
            
            # Test arduino libraries
            arduino_path = self.project_root / 'arduino_libraries.txt'
            with open(arduino_path, 'r') as f:
                arduino_libs = f.read()
            
            required_arduino_libs = ['ArduinoJson', 'WiFi', 'WebServer']
            missing_arduino = []
            
            for lib in required_arduino_libs:
                if lib not in arduino_libs:
                    missing_arduino.append(lib)
            
            if missing_arduino:
                print_failure(f"Missing Arduino libraries: {', '.join(missing_arduino)}")
                self.test_results['failed'] += 1
                return False
            
            print_success("Configuration files validated")
            self.test_results['passed'] += 1
            return True
            
        except Exception as e:
            print_failure(f"Configuration validation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def test_deployment_script(self):
        """Test deployment script"""
        print_test("Testing deployment script...")
        
        try:
            deploy_path = self.project_root / 'deploy.sh'
            
            if not deploy_path.exists():
                print_failure("Deploy script not found")
                self.test_results['failed'] += 1
                return False
            
            # Check if script is executable
            if not os.access(deploy_path, os.X_OK):
                print_warning("Deploy script is not executable")
                self.test_results['warnings'] += 1
            
            with open(deploy_path, 'r') as f:
                script_content = f.read()
            
            required_functions = [
                'check_prerequisites()',
                'setup_python_env()',
                'deploy_smart_contract()',
                'configure_esp32()'
            ]
            
            missing_functions = []
            for func in required_functions:
                if func not in script_content:
                    missing_functions.append(func)
            
            if missing_functions:
                print_failure(f"Deploy script missing functions: {', '.join(missing_functions)}")
                self.test_results['failed'] += 1
                return False
            
            print_success("Deployment script structure validated")
            self.test_results['passed'] += 1
            return True
            
        except Exception as e:
            print_failure(f"Deployment script validation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def test_documentation(self):
        """Test documentation completeness"""
        print_test("Testing documentation...")
        
        try:
            readme_path = self.project_root / 'README.md'
            with open(readme_path, 'r') as f:
                readme_content = f.read()
            
            required_sections = [
                '## 🌟 Features',
                '## 🏗️ Architecture',
                '## 📦 Installation',
                '## 🔧 Configuration',
                '## 🧪 Testing',
                '## 🚨 Troubleshooting'
            ]
            
            missing_sections = []
            for section in required_sections:
                if section not in readme_content:
                    missing_sections.append(section)
            
            if missing_sections:
                print_failure(f"README missing sections: {', '.join(missing_sections)}")
                self.test_results['failed'] += 1
                return False
            
            if len(readme_content) < 1000:
                print_warning("README seems too short (< 1000 chars)")
                self.test_results['warnings'] += 1
            
            print_success("Documentation structure validated")
            self.test_results['passed'] += 1
            return True
            
        except Exception as e:
            print_failure(f"Documentation validation failed: {e}")
            self.test_results['failed'] += 1
            return False
    
    def run_all_tests(self):
        """Run all test suites"""
        print(f"{Colors.BOLD}🧪 ESP32 DePIN Hotspot System Tests{Colors.END}")
        print("=" * 50)
        print()
        
        # Run all test methods
        test_methods = [
            self.test_project_structure,
            self.test_smart_contract_compilation,
            self.test_web_interface_files,
            self.test_esp32_firmware_structure,
            self.test_configuration_files,
            self.test_deployment_script,
            self.test_documentation
        ]
        
        for test_method in test_methods:
            try:
                test_method()
            except Exception as e:
                print_failure(f"Test {test_method.__name__} crashed: {e}")
                self.test_results['failed'] += 1
            print()
        
        # Print summary
        print("=" * 50)
        print(f"{Colors.BOLD}Test Summary{Colors.END}")
        print(f"✅ Passed: {Colors.GREEN}{self.test_results['passed']}{Colors.END}")
        print(f"❌ Failed: {Colors.RED}{self.test_results['failed']}{Colors.END}")
        print(f"⚠️  Warnings: {Colors.YELLOW}{self.test_results['warnings']}{Colors.END}")
        
        total_tests = self.test_results['passed'] + self.test_results['failed']
        if total_tests > 0:
            success_rate = (self.test_results['passed'] / total_tests) * 100
            print(f"📊 Success Rate: {success_rate:.1f}%")
        
        print()
        
        if self.test_results['failed'] == 0:
            print(f"{Colors.GREEN}{Colors.BOLD}🎉 All tests passed! System is ready for deployment.{Colors.END}")
            return True
        else:
            print(f"{Colors.RED}{Colors.BOLD}❌ Some tests failed. Please fix issues before deployment.{Colors.END}")
            return False

def main():
    """Main function to run tests"""
    tester = DePINHotspotTester()
    success = tester.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    main()