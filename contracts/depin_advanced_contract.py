"""
AlgoFi DePIN Advanced Bandwidth Marketplace - Fund Locking & Release System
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
    operator_locked_stake = Bytes("op_locked")
    operator_revenue = Bytes("op_rev")
    operator_sessions = Bytes("op_sessions") 
    operator_data_served = Bytes("op_data")
    operator_active = Bytes("op_active")
    operator_last_payment = Bytes("op_last_pay")
    operator_reputation = Bytes("op_rep")  # 0-1000 score
    operator_penalties = Bytes("op_penalties")
    
    # Escrow State Keys
    escrow_amount = Bytes("escrow_amt")
    escrow_operator = Bytes("escrow_op")
    escrow_timestamp = Bytes("escrow_time")
    escrow_session_id = Bytes("escrow_session")
    
    # Minimum stake requirement (1 ALGO = 1,000,000 microALGO)
    MIN_STAKE = Int(1000000)
    MAX_PENALTY_RATE = Int(200)  # 20% max penalty
    REPUTATION_THRESHOLD = Int(700)  # Minimum reputation to operate
    
    # Helper: Calculate platform fee
    @Subroutine(TealType.uint64)
    def calculate_fee(amount):
        return amount * App.globalGet(platform_fee) / Int(10000)
    
    # Helper: Update reputation based on performance
    @Subroutine(TealType.none)
    def update_reputation(operator_addr, performance_score):
        current_rep = App.localGet(operator_addr, operator_reputation)
        # Simple moving average: new_rep = (old_rep * 0.9) + (performance * 0.1)
        new_rep = (current_rep * Int(9) + performance_score * Int(1)) / Int(10)
        App.localPut(operator_addr, operator_reputation, new_rep)
    
    # 1. STAKE FUNDS (Operator locks funds as collateral)
    stake_funds_logic = Seq([
        # Verify minimum stake amount
        Assert(Gtxn[1].amount() >= MIN_STAKE),
        Assert(Gtxn[1].type_enum() == TxnType.Payment),
        Assert(Gtxn[1].receiver() == Global.current_application_address()),
        
        # Store stake information
        App.localPut(Txn.accounts[1], operator_stake, 
                    App.localGet(Txn.accounts[1], operator_stake) + Gtxn[1].amount()),
        App.localPut(Txn.accounts[1], operator_active, Int(1)),
        App.localPut(Txn.accounts[1], operator_reputation, Int(1000)), # Start with max reputation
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
        # Verify escrow payment
        Assert(Gtxn[1].amount() > Int(0)),
        Assert(Gtxn[1].type_enum() == TxnType.Payment),
        Assert(Gtxn[1].receiver() == Global.current_application_address()),
        
        # Verify operator is active and has good reputation
        Assert(App.localGet(Txn.accounts[2], operator_active) == Int(1)),
        Assert(App.localGet(Txn.accounts[2], operator_reputation) >= REPUTATION_THRESHOLD),
        
        # Store escrow details
        App.localPut(Txn.accounts[1], escrow_amount, Gtxn[1].amount()),
        App.localPut(Txn.accounts[1], escrow_operator, Txn.accounts[2]),
        App.localPut(Txn.accounts[1], escrow_timestamp, Global.latest_timestamp()),
        App.localPut(Txn.accounts[1], escrow_session_id, Btoi(Txn.application_args[1])),
        
        Int(1)
    ])
    
    # 3. COMPLETE SERVICE (Release escrow to operator)
    complete_service_logic = Seq([
        # Verify escrow exists
        Assert(App.localGet(Txn.accounts[1], escrow_amount) > Int(0)),
        
        # Get escrow details
        escrow_amt := App.localGet(Txn.accounts[1], escrow_amount),
        operator_addr := App.localGet(Txn.accounts[1], escrow_operator),
        
        # Calculate platform fee
        fee_amount := calculate_fee(escrow_amt),
        operator_payment := escrow_amt - fee_amount,
        
        # Update operator stats
        App.localPut(operator_addr, operator_revenue,
                    App.localGet(operator_addr, operator_revenue) + operator_payment),
        App.localPut(operator_addr, operator_sessions,
                    App.localGet(operator_addr, operator_sessions) + Int(1)),
        App.localPut(operator_addr, operator_data_served,
                    App.localGet(operator_addr, operator_data_served) + Btoi(Txn.application_args[1])),
        App.localPut(operator_addr, operator_last_payment, Global.latest_timestamp()),
        
        # Update reputation (good service = +50 points)
        update_reputation(operator_addr, Int(950)),
        
        # Send payment to operator
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: operator_addr,
            TxnField.amount: operator_payment,
        }),
        InnerTxnBuilder.Submit(),
        
        # Clear escrow
        App.localDel(Txn.accounts[1], escrow_amount),
        App.localDel(Txn.accounts[1], escrow_operator),
        App.localDel(Txn.accounts[1], escrow_timestamp),
        App.localDel(Txn.accounts[1], escrow_session_id),
        
        # Update global revenue
        App.globalPut(total_revenue, App.globalGet(total_revenue) + operator_payment),
        
        Int(1)
    ])
    
    # 4. SLASH OPERATOR (Penalize bad behavior)
    slash_operator_logic = Seq([
        # Only owner or reputation system can slash
        Assert(Or(
            Txn.sender() == App.globalGet(contract_owner),
            App.localGet(Txn.accounts[1], operator_reputation) < REPUTATION_THRESHOLD
        )),
        
        # Calculate penalty amount
        stake_amount := App.localGet(Txn.accounts[1], operator_stake),
        penalty_rate := Btoi(Txn.application_args[1]),  # Penalty rate in basis points
        Assert(penalty_rate <= MAX_PENALTY_RATE),
        
        penalty_amount := stake_amount * penalty_rate / Int(10000),
        
        # Apply penalty
        App.localPut(Txn.accounts[1], operator_stake, stake_amount - penalty_amount),
        App.localPut(Txn.accounts[1], operator_penalties,
                    App.localGet(Txn.accounts[1], operator_penalties) + penalty_amount),
        
        # Reduce reputation
        update_reputation(Txn.accounts[1], Int(300)),
        
        # Deactivate if stake too low
        If(App.localGet(Txn.accounts[1], operator_stake) < MIN_STAKE,
           App.localPut(Txn.accounts[1], operator_active, Int(0))
        ),
        
        # Send penalty to platform
        If(penalty_amount > Int(0),
            Seq([
                InnerTxnBuilder.Begin(),
                InnerTxnBuilder.SetFields({
                    TxnField.type_enum: TxnType.Payment,
                    TxnField.receiver: App.globalGet(contract_owner),
                    TxnField.amount: penalty_amount,
                }),
                InnerTxnBuilder.Submit()
            ])
        ),
        
        Int(1)
    ])
    
    # 5. WITHDRAW STAKE (Operator withdraws unlocked stake)
    withdraw_stake_logic = Seq([
        # Verify operator owns the stake
        Assert(Txn.sender() == Txn.accounts[1]),
        
        # Check withdrawal amount
        withdrawal_amount := Btoi(Txn.application_args[1]),
        current_stake := App.localGet(Txn.accounts[1], operator_stake),
        locked_amount := App.localGet(Txn.accounts[1], operator_locked_stake),
        
        available_amount := current_stake - locked_amount,
        
        # Verify sufficient unlocked funds
        Assert(withdrawal_amount <= available_amount),
        Assert(available_amount >= withdrawal_amount),
        
        # Maintain minimum stake if still active
        If(App.localGet(Txn.accounts[1], operator_active) == Int(1),
           Assert((current_stake - withdrawal_amount) >= MIN_STAKE)
        ),
        
        # Update stake balance
        App.localPut(Txn.accounts[1], operator_stake, current_stake - withdrawal_amount),
        
        # Send withdrawal
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[1],
            TxnField.amount: withdrawal_amount,
        }),
        InnerTxnBuilder.Submit(),
        
        # Update global locked amount
        App.globalPut(total_locked, App.globalGet(total_locked) - withdrawal_amount),
        
        Int(1)
    ])
    
    # 6. REFUND ESCROW (User gets refund for failed service)
    refund_escrow_logic = Seq([
        # Verify refund conditions
        Assert(Or(
            # Owner can always refund
            Txn.sender() == App.globalGet(contract_owner),
            # User can refund after timeout (1 hour = 3600 seconds)
            And(
                Txn.sender() == Txn.accounts[1],
                Global.latest_timestamp() > (App.localGet(Txn.accounts[1], escrow_timestamp) + Int(3600))
            )
        )),
        
        # Get escrow amount
        refund_amount := App.localGet(Txn.accounts[1], escrow_amount),
        Assert(refund_amount > Int(0)),
        
        # Penalize operator for failed service
        operator_addr := App.localGet(Txn.accounts[1], escrow_operator),
        update_reputation(operator_addr, Int(200)),
        
        # Send refund to user
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[1],
            TxnField.amount: refund_amount,
        }),
        InnerTxnBuilder.Submit(),
        
        # Clear escrow
        App.localDel(Txn.accounts[1], escrow_amount),
        App.localDel(Txn.accounts[1], escrow_operator),
        App.localDel(Txn.accounts[1], escrow_timestamp),
        App.localDel(Txn.accounts[1], escrow_session_id),
        
        Int(1)
    ])
    
    # 7. EMERGENCY PAUSE (Owner can pause all operations)
    emergency_pause_logic = Seq([
        Assert(Txn.sender() == App.globalGet(contract_owner)),
        App.globalPut(emergency_pause, Btoi(Txn.application_args[1])), # 1 = paused, 0 = active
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
        
        # Check if paused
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
             
             # Legacy track_revenue (for backward compatibility)
             [Txn.application_args[0] == Bytes("track_revenue"), complete_service_logic],
             
             # Default reject
             [Int(1), Int(0)]
         )],
        
        # Allow opt-in
        [Txn.on_completion() == OnComplete.OptIn, Int(1)],
        
        # Allow close out (with stake withdrawal)
        [Txn.on_completion() == OnComplete.CloseOut,
         Seq([
             # Auto-withdraw all available stake
             If(App.localGet(Txn.sender(), operator_stake) > Int(0),
                Seq([
                    available := App.localGet(Txn.sender(), operator_stake) - App.localGet(Txn.sender(), operator_locked_stake),
                    If(available > Int(0),
                        Seq([
                            InnerTxnBuilder.Begin(),
                            InnerTxnBuilder.SetFields({
                                TxnField.type_enum: TxnType.Payment,
                                TxnField.receiver: Txn.sender(),
                                TxnField.amount: available,
                            }),
                            InnerTxnBuilder.Submit(),
                            App.globalPut(total_locked, App.globalGet(total_locked) - available)
                        ])
                    )
                ])
             ),
             Int(1)
         ])],
        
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
    """Clear state program - auto-withdraw on clear"""
    return Seq([
        # Try to withdraw any remaining stake
        If(App.localGet(Int(0), Bytes("op_stake")) > Int(0),
            InnerTxnBuilder.Begin(),
            InnerTxnBuilder.SetFields({
                TxnField.type_enum: TxnType.Payment,
                TxnField.receiver: Txn.sender(),
                TxnField.amount: App.localGet(Int(0), Bytes("op_stake")),
            }),
            InnerTxnBuilder.Submit()
        ),
        Int(1)
    ])

if __name__ == "__main__":
    # Compile the contract
    approval_program = advanced_depin_contract()
    clear_program = clear_state_program()
    
    # Print the TEAL code
    print("=== ADVANCED DEPIN APPROVAL PROGRAM ===")
    print(compileTeal(approval_program, Mode.Application, version=8))
    print("\n=== ADVANCED DEPIN CLEAR STATE PROGRAM ===") 
    print(compileTeal(clear_program, Mode.Application, version=8))