"""
AlgoFi DePIN Bandwidth Marketplace Smart Contract - WORKING VERSION
Simple and functional contract for revenue tracking
"""

from pyteal import *

def bandwidth_marketplace_contract():
    """
    DePIN Bandwidth Marketplace Contract - Focused on track_revenue function
    """
    
    # Global State Keys
    total_operators = Bytes("total_ops")
    total_revenue = Bytes("total_rev")
    contract_owner = Bytes("owner")
    
    # Operator State Keys  
    operator_revenue = Bytes("op_rev")
    operator_sessions = Bytes("op_sessions")
    operator_data_served = Bytes("op_data")
    operator_active = Bytes("op_active")
    
    # Track revenue for an operator (PRIMARY FUNCTION)
    track_revenue_logic = Seq([
        # Verify operator is registered and active
        Assert(App.localGet(Txn.accounts[1], operator_active) == Int(1)),
        
        # Update operator statistics
        App.localPut(Txn.accounts[1], operator_revenue, 
                    App.localGet(Txn.accounts[1], operator_revenue) + Btoi(Txn.application_args[1])),
        App.localPut(Txn.accounts[1], operator_sessions,
                    App.localGet(Txn.accounts[1], operator_sessions) + Btoi(Txn.application_args[2])),
        App.localPut(Txn.accounts[1], operator_data_served,
                    App.localGet(Txn.accounts[1], operator_data_served) + Btoi(Txn.application_args[3])),
        
        # Update global total revenue
        App.globalPut(total_revenue, App.globalGet(total_revenue) + Btoi(Txn.application_args[1])),
        
        Int(1)
    ])
    
    # Register operator logic
    register_logic = Seq([
        # Initialize operator data
        App.localPut(Txn.accounts[1], operator_active, Int(1)),
        App.localPut(Txn.accounts[1], operator_revenue, Int(0)),
        App.localPut(Txn.accounts[1], operator_sessions, Int(0)),
        App.localPut(Txn.accounts[1], operator_data_served, Int(0)),
        
        # Update global counters
        App.globalPut(total_operators, App.globalGet(total_operators) + Int(1)),
        
        Int(1)
    ])
    
    # Initialize contract
    init_logic = Seq([
        App.globalPut(contract_owner, Txn.sender()),
        App.globalPut(total_operators, Int(0)),
        App.globalPut(total_revenue, Int(0)),
        Int(1)
    ])

    # Main program logic
    program = Cond(
        # Contract creation
        [Txn.application_id() == Int(0), init_logic],
        
        # NoOp calls
        [Txn.on_completion() == OnComplete.NoOp,
         Cond(
             # Register new operator
             [Txn.application_args[0] == Bytes("register"), register_logic],
             
             # Track revenue (PRIMARY FUNCTION)
             [Txn.application_args[0] == Bytes("track_revenue"), track_revenue_logic],
             
             # Default - reject all other operations
             [Int(1), Int(0)]
         )],
        
        # Allow opt-in
        [Txn.on_completion() == OnComplete.OptIn, Int(1)],
        
        # Allow close out
        [Txn.on_completion() == OnComplete.CloseOut, Int(1)],
        
        # Only owner can update/delete
        [Txn.on_completion() == OnComplete.UpdateApplication, 
         Txn.sender() == App.globalGet(contract_owner)],
         
        [Txn.on_completion() == OnComplete.DeleteApplication,
         Txn.sender() == App.globalGet(contract_owner)],
        
        # Default reject all other completion types
        [Int(1), Int(0)]
    )
    
    return program

def clear_state_program():
    """Clear state program"""
    return Int(1)

if __name__ == "__main__":
    # Compile the contract
    approval_program = bandwidth_marketplace_contract()
    clear_program = clear_state_program()
    
    # Print the TEAL code
    print("=== APPROVAL PROGRAM ===")
    print(compileTeal(approval_program, Mode.Application, version=8))
    print("\n=== CLEAR STATE PROGRAM ===") 
    print(compileTeal(clear_program, Mode.Application, version=8))