"""
AlgoFi DePIN Advanced Bandwidth Marketplace - Fund Locking & Release System (FIXED)
Features:
- Operator staking with penalties
- Escrow system for user payments
- Automated reward distribution  
- Slashing for bad behavior
- Emergency withdrawals
"""

from pyteal import *

def advanced_depin_contract():
    """
    Advanced DePIN contract with fund locking and proper release mechanisms
    """
    
    # Global State Keys
    total_operators = Bytes("total_ops")
    total_revenue = Bytes("total_rev")
    total_locked = Bytes("total_locked")
    contract_owner = Bytes("owner")
    platform_fee = Bytes("fee_rate")  # 5% = 500 basis points
    emergency_pause = Bytes("paused")
    
    # Operator State Keys
    operator_stake = Bytes("op_stake")
    operator_revenue = Bytes("op_rev")
    operator_sessions = Bytes("op_sessions") 
    operator_data_served = Bytes("op_data")
    operator_active = Bytes("op_active")
    operator_reputation = Bytes("op_rep")  # 0-1000 score
    operator_penalties = Bytes("op_penalties")
    
    # Escrow State Keys (stored in user's local state)
    escrow_amount = Bytes("escrow_amt")
    escrow_operator = Bytes("escrow_op")
    escrow_timestamp = Bytes("escrow_time")
    
    # Constants
    MIN_STAKE = Int(1000000)  # 1 ALGO minimum stake
    MAX_PENALTY_RATE = Int(2000)  # 20% max penalty (basis points)
    REPUTATION_THRESHOLD = Int(700)  # Minimum reputation to operate
    ESCROW_TIMEOUT = Int(3600)  # 1 hour timeout for escrows
    
    # 1. STAKE FUNDS (Operator locks funds as collateral)
    stake_funds_logic = Seq([
        # Verify minimum stake amount via grouped payment transaction
        Assert(Gtxn[1].amount() >= MIN_STAKE),
        Assert(Gtxn[1].type_enum() == TxnType.Payment),
        Assert(Gtxn[1].receiver() == Global.current_application_address()),
        
        # Store stake information
        App.localPut(Txn.accounts[1], operator_stake, 
                    App.localGet(Txn.accounts[1], operator_stake) + Gtxn[1].amount()),
        App.localPut(Txn.accounts[1], operator_active, Int(1)),
        App.localPut(Txn.accounts[1], operator_reputation, Int(1000)),
        App.localPut(Txn.accounts[1], operator_revenue, Int(0)),
        App.localPut(Txn.accounts[1], operator_sessions, Int(0)),
        App.localPut(Txn.accounts[1], operator_data_served, Int(0)),
        App.localPut(Txn.accounts[1], operator_penalties, Int(0)),
        
        # Update global counters
        App.globalPut(total_operators, App.globalGet(total_operators) + Int(1)),
        App.globalPut(total_locked, App.globalGet(total_locked) + Gtxn[1].amount()),
        
        Int(1)
    ])
    
    # 2. CREATE ESCROW (User locks payment for service)
    create_escrow_logic = Seq([
        # Verify escrow payment via grouped transaction
        Assert(Gtxn[1].amount() > Int(0)),
        Assert(Gtxn[1].type_enum() == TxnType.Payment),
        Assert(Gtxn[1].receiver() == Global.current_application_address()),
        
        # Verify operator is active and has good reputation
        Assert(App.localGet(Txn.accounts[2], operator_active) == Int(1)),
        Assert(App.localGet(Txn.accounts[2], operator_reputation) >= REPUTATION_THRESHOLD),
        
        # Store escrow details in user's local state
        App.localPut(Txn.accounts[1], escrow_amount, Gtxn[1].amount()),
        App.localPut(Txn.accounts[1], escrow_operator, Txn.accounts[2]),
        App.localPut(Txn.accounts[1], escrow_timestamp, Global.latest_timestamp()),
        
        Int(1)
    ])
    
    # 3. COMPLETE SERVICE (Release escrow to operator)
    complete_service_logic = Seq([
        # Verify escrow exists
        Assert(App.localGet(Txn.accounts[1], escrow_amount) > Int(0)),
        
        # Calculate platform fee (5%)
        App.localPut(Int(0), Bytes("temp_escrow"), App.localGet(Txn.accounts[1], escrow_amount)),
        App.localPut(Int(0), Bytes("temp_fee"), App.localGet(Int(0), Bytes("temp_escrow")) * App.globalGet(platform_fee) / Int(10000)),
        App.localPut(Int(0), Bytes("temp_payment"), App.localGet(Int(0), Bytes("temp_escrow")) - App.localGet(Int(0), Bytes("temp_fee"))),
        
        # Update operator stats
        App.localPut(Txn.accounts[2], operator_revenue,
                    App.localGet(Txn.accounts[2], operator_revenue) + App.localGet(Int(0), Bytes("temp_payment"))),
        App.localPut(Txn.accounts[2], operator_sessions,
                    App.localGet(Txn.accounts[2], operator_sessions) + Int(1)),
        App.localPut(Txn.accounts[2], operator_data_served,
                    App.localGet(Txn.accounts[2], operator_data_served) + Btoi(Txn.application_args[1])),
        
        # Update reputation (good service)
        App.localPut(Txn.accounts[2], operator_reputation,
                    (App.localGet(Txn.accounts[2], operator_reputation) * Int(9) + Int(950)) / Int(10)),
        
        # Send payment to operator
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[2],
            TxnField.amount: App.localGet(Int(0), Bytes("temp_payment")),
        }),
        InnerTxnBuilder.Submit(),
        
        # Clear escrow
        App.localDel(Txn.accounts[1], escrow_amount),
        App.localDel(Txn.accounts[1], escrow_operator),
        App.localDel(Txn.accounts[1], escrow_timestamp),
        
        # Update global revenue
        App.globalPut(total_revenue, App.globalGet(total_revenue) + App.localGet(Int(0), Bytes("temp_payment"))),
        
        # Clean up temp variables
        App.localDel(Int(0), Bytes("temp_escrow")),
        App.localDel(Int(0), Bytes("temp_fee")),
        App.localDel(Int(0), Bytes("temp_payment")),
        
        Int(1)
    ])
    
    # 4. SLASH OPERATOR (Penalize bad behavior)
    slash_operator_logic = Seq([
        # Only owner can slash
        Assert(Txn.sender() == App.globalGet(contract_owner)),
        
        # Calculate penalty
        App.localPut(Int(0), Bytes("temp_stake"), App.localGet(Txn.accounts[1], operator_stake)),
        App.localPut(Int(0), Bytes("temp_penalty_rate"), Btoi(Txn.application_args[1])),
        Assert(App.localGet(Int(0), Bytes("temp_penalty_rate")) <= MAX_PENALTY_RATE),
        
        App.localPut(Int(0), Bytes("temp_penalty"), 
                    App.localGet(Int(0), Bytes("temp_stake")) * App.localGet(Int(0), Bytes("temp_penalty_rate")) / Int(10000)),
        
        # Apply penalty
        App.localPut(Txn.accounts[1], operator_stake, 
                    App.localGet(Int(0), Bytes("temp_stake")) - App.localGet(Int(0), Bytes("temp_penalty"))),
        App.localPut(Txn.accounts[1], operator_penalties,
                    App.localGet(Txn.accounts[1], operator_penalties) + App.localGet(Int(0), Bytes("temp_penalty"))),
        
        # Reduce reputation
        App.localPut(Txn.accounts[1], operator_reputation,
                    (App.localGet(Txn.accounts[1], operator_reputation) * Int(9) + Int(300)) / Int(10)),
        
        # Deactivate if stake too low
        If(App.localGet(Txn.accounts[1], operator_stake) < MIN_STAKE,
           App.localPut(Txn.accounts[1], operator_active, Int(0))
        ),
        
        # Send penalty to platform if > 0
        If(App.localGet(Int(0), Bytes("temp_penalty")) > Int(0),
            Seq([
                InnerTxnBuilder.Begin(),
                InnerTxnBuilder.SetFields({
                    TxnField.type_enum: TxnType.Payment,
                    TxnField.receiver: App.globalGet(contract_owner),
                    TxnField.amount: App.localGet(Int(0), Bytes("temp_penalty")),
                }),
                InnerTxnBuilder.Submit()
            ])
        ),
        
        # Clean up temp variables
        App.localDel(Int(0), Bytes("temp_stake")),
        App.localDel(Int(0), Bytes("temp_penalty_rate")),
        App.localDel(Int(0), Bytes("temp_penalty")),
        
        Int(1)
    ])
    
    # 5. WITHDRAW STAKE (Operator withdraws stake)
    withdraw_stake_logic = Seq([
        # Verify operator owns the stake
        Assert(Txn.sender() == Txn.accounts[1]),
        
        # Get withdrawal amount and current stake
        App.localPut(Int(0), Bytes("temp_withdrawal"), Btoi(Txn.application_args[1])),
        App.localPut(Int(0), Bytes("temp_current_stake"), App.localGet(Txn.accounts[1], operator_stake)),
        
        # Verify sufficient funds
        Assert(App.localGet(Int(0), Bytes("temp_withdrawal")) <= App.localGet(Int(0), Bytes("temp_current_stake"))),
        
        # Maintain minimum stake if still active
        If(App.localGet(Txn.accounts[1], operator_active) == Int(1),
           Assert((App.localGet(Int(0), Bytes("temp_current_stake")) - App.localGet(Int(0), Bytes("temp_withdrawal"))) >= MIN_STAKE)
        ),
        
        # Update stake balance
        App.localPut(Txn.accounts[1], operator_stake, 
                    App.localGet(Int(0), Bytes("temp_current_stake")) - App.localGet(Int(0), Bytes("temp_withdrawal"))),
        
        # Send withdrawal
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[1],
            TxnField.amount: App.localGet(Int(0), Bytes("temp_withdrawal")),
        }),
        InnerTxnBuilder.Submit(),
        
        # Update global locked amount
        App.globalPut(total_locked, App.globalGet(total_locked) - App.localGet(Int(0), Bytes("temp_withdrawal"))),
        
        # Clean up temp variables
        App.localDel(Int(0), Bytes("temp_withdrawal")),
        App.localDel(Int(0), Bytes("temp_current_stake")),
        
        Int(1)
    ])
    
    # 6. REFUND ESCROW (User gets refund for failed service)
    refund_escrow_logic = Seq([
        # Verify refund conditions
        Assert(Or(
            # Owner can always refund
            Txn.sender() == App.globalGet(contract_owner),
            # User can refund after timeout
            And(
                Txn.sender() == Txn.accounts[1],
                Global.latest_timestamp() > (App.localGet(Txn.accounts[1], escrow_timestamp) + ESCROW_TIMEOUT)
            )
        )),
        
        # Get escrow amount and verify it exists
        App.localPut(Int(0), Bytes("temp_refund"), App.localGet(Txn.accounts[1], escrow_amount)),
        Assert(App.localGet(Int(0), Bytes("temp_refund")) > Int(0)),
        
        # Penalize operator for failed service
        App.localPut(Txn.accounts[2], operator_reputation,
                    (App.localGet(Txn.accounts[2], operator_reputation) * Int(9) + Int(200)) / Int(10)),
        
        # Send refund to user
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[1],
            TxnField.amount: App.localGet(Int(0), Bytes("temp_refund")),
        }),
        InnerTxnBuilder.Submit(),
        
        # Clear escrow
        App.localDel(Txn.accounts[1], escrow_amount),
        App.localDel(Txn.accounts[1], escrow_operator),
        App.localDel(Txn.accounts[1], escrow_timestamp),
        
        # Clean up temp variables
        App.localDel(Int(0), Bytes("temp_refund")),
        
        Int(1)
    ])
    
    # 7. EMERGENCY PAUSE (Owner can pause all operations)
    emergency_pause_logic = Seq([
        Assert(Txn.sender() == App.globalGet(contract_owner)),
        App.globalPut(emergency_pause, Btoi(Txn.application_args[1])),
        Int(1)
    ])
    
    # Initialize contract
    init_logic = Seq([
        App.globalPut(contract_owner, Txn.sender()),
        App.globalPut(total_operators, Int(0)),
        App.globalPut(total_revenue, Int(0)),
        App.globalPut(total_locked, Int(0)),
        App.globalPut(platform_fee, Int(500)),  # 5% fee
        App.globalPut(emergency_pause, Int(0)), # Not paused
        Int(1)
    ])
    
    # Main program logic
    program = Cond(
        # Contract creation
        [Txn.application_id() == Int(0), init_logic],
        
        # Check if paused (reject if paused)
        [App.globalGet(emergency_pause) == Int(1), Int(0)],
        
        # NoOp calls (main functions)
        [Txn.on_completion() == OnComplete.NoOp,
         Cond(
             # Stake funds
             [Txn.application_args[0] == Bytes("stake"), stake_funds_logic],
             
             # Create escrow
             [Txn.application_args[0] == Bytes("escrow"), create_escrow_logic],
             
             # Complete service
             [Txn.application_args[0] == Bytes("complete"), complete_service_logic],
             
             # Slash operator
             [Txn.application_args[0] == Bytes("slash"), slash_operator_logic],
             
             # Withdraw stake
             [Txn.application_args[0] == Bytes("withdraw"), withdraw_stake_logic],
             
             # Refund escrow
             [Txn.application_args[0] == Bytes("refund"), refund_escrow_logic],
             
             # Emergency pause
             [Txn.application_args[0] == Bytes("pause"), emergency_pause_logic],
             
             # Legacy track_revenue (backward compatibility)
             [Txn.application_args[0] == Bytes("track_revenue"), complete_service_logic],
             
             # Default reject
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
        
        # Default reject
        [Int(1), Int(0)]
    )
    
    return program

def clear_state_program():
    """Clear state program"""
    return Int(1)

if __name__ == "__main__":
    # Compile the contract
    approval_program = advanced_depin_contract()
    clear_program = clear_state_program()
    
    # Print the TEAL code
    print("=== ADVANCED DEPIN APPROVAL PROGRAM ===")
    print(compileTeal(approval_program, Mode.Application, version=8))
    print("\n=== ADVANCED DEPIN CLEAR STATE PROGRAM ===") 
    print(compileTeal(clear_program, Mode.Application, version=8))