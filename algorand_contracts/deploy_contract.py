import json
import base64
from algosdk import account, mnemonic
from algosdk.v2client import algod
from algosdk.transaction import ApplicationCreateTxn, StateSchema, OnComplete
from algosdk.logic import get_application_address
import pyteal

# Algorand node configuration
algod_address = "https://testnet-api.algonode.cloud"
algod_token = ""

def compile_program(client, source_code):
    compile_response = client.compile(source_code)
    return base64.b64decode(compile_response['result'])

def create_app(client, private_key, approval_program, clear_program):
    # Define app schema
    global_schema = StateSchema(num_uints=5, num_byte_slices=2)  # operator_wallet, total_earnings, etc.
    local_schema = StateSchema(num_uints=2, num_byte_slices=1)   # user_sessions, user_total_spent
    
    # Get account from private key
    sender = account.address_from_private_key(private_key)
    
    # Get suggested params
    params = client.suggested_params()
    
    # Create unsigned transaction
    txn = ApplicationCreateTxn(
        sender=sender,
        sp=params,
        on_complete=OnComplete.NoOpOC,
        approval_program=approval_program,
        clear_program=clear_program,
        global_schema=global_schema,
        local_schema=local_schema,
        app_args=["register_hotspot"]
    )
    
    # Sign transaction
    signed_txn = txn.sign(private_key)
    
    # Submit transaction
    tx_id = client.send_transaction(signed_txn)
    
    # Wait for confirmation
    confirmed_txn = client.wait_for_confirmation(tx_id, 4)
    
    # Get app ID
    app_id = confirmed_txn["application-index"]
    print(f"App created with ID: {app_id}")
    
    return app_id

def main():
    # Initialize algod client
    algod_client = algod.AlgodClient(algod_token, algod_address)
    
    # Import the PyTeal program
    from hotspot_depin import approval_program, clear_state_program
    
    # Compile programs
    approval_teal = pyteal.compileTeal(approval_program(), pyteal.Mode.Application, version=8)
    clear_state_teal = pyteal.compileTeal(clear_state_program(), pyteal.Mode.Application, version=8)
    
    approval_program_compiled = compile_program(algod_client, approval_teal)
    clear_state_program_compiled = compile_program(algod_client, clear_state_teal)
    
    # Replace with your account's private key (mnemonic)
    # Generate with: account.generate_account()
    mnemonic_phrase = "YOUR_25_WORD_MNEMONIC_PHRASE_HERE"
    private_key = mnemonic.to_private_key(mnemonic_phrase)
    
    # Deploy the contract
    app_id = create_app(
        algod_client, 
        private_key, 
        approval_program_compiled, 
        clear_state_program_compiled
    )
    
    # Save app info
    app_info = {
        "app_id": app_id,
        "app_address": get_application_address(app_id),
        "creator_address": account.address_from_private_key(private_key)
    }
    
    with open("deployed_app.json", "w") as f:
        json.dump(app_info, f, indent=2)
    
    print(f"Contract deployed successfully!")
    print(f"App ID: {app_id}")
    print(f"App Address: {app_info['app_address']}")

if __name__ == "__main__":
    main()