from pyteal import *

def approval_program():
    # Global state variables
    operator_wallet = Bytes("operator_wallet")
    total_earnings = Bytes("total_earnings")
    total_data_served = Bytes("total_data_served")
    hotspot_reputation = Bytes("hotspot_reputation")
    is_active = Bytes("is_active")
    
    # Local state variables (per user)
    user_sessions = Bytes("user_sessions")
    user_total_spent = Bytes("user_total_spent")
    
    # Application methods
    register_hotspot = Bytes("register_hotspot")
    make_payment = Bytes("make_payment")
    report_usage = Bytes("report_usage")
    claim_rewards = Bytes("claim_rewards")
    get_stats = Bytes("get_stats")
    
    @Subroutine(TealType.none)
    def register_hotspot_logic():
        return Seq([
            # Verify this is the first call or operator is updating
            Assert(Or(
                App.globalGet(operator_wallet) == Bytes(""),
                App.globalGet(operator_wallet) == Txn.sender()
            )),
            
            # Set operator wallet
            App.globalPut(operator_wallet, Txn.sender()),
            App.globalPut(total_earnings, Int(0)),
            App.globalPut(total_data_served, Int(0)),
            App.globalPut(hotspot_reputation, Int(100)),  # Start with 100 reputation
            App.globalPut(is_active, Int(1)),
            
            Return(Int(1))
        ])
    
    @Subroutine(TealType.none)
    def make_payment_logic():
        data_amount = Btoi(Txn.application_args[1])  # MB of data purchased
        payment_amount = Btoi(Txn.application_args[2])  # microALGO amount
        
        return Seq([
            # Verify hotspot is active
            Assert(App.globalGet(is_active) == Int(1)),
            
            # Verify payment amount is correct (1000 microALGO per MB minimum)
            Assert(payment_amount >= data_amount * Int(1000)),
            
            # Verify payment transaction is present
            Assert(Gtxn[1].type_enum() == TxnType.Payment),
            Assert(Gtxn[1].receiver() == App.globalGet(operator_wallet)),
            Assert(Gtxn[1].amount() >= payment_amount),
            
            # Update global
            App.globalPut(total_earnings, 
                App.globalGet(total_earnings) + payment_amount
            ),
            
            # Update user local state
            App.localPut(Txn.sender(), user_sessions,
                App.localGet(Txn.sender(), user_sessions) + Int(1)
            ),
            App.localPut(Txn.sender(), user_total_spent,
                App.localGet(Txn.sender(), user_total_spent) + payment_amount
            ),
            
            Return(Int(1))
        ])
    
    @Subroutine(TealType.none)
    def report_usage_logic():
        data_served = Btoi(Txn.application_args[1])  # MB served
        uptime_percentage = Btoi(Txn.application_args[2])  # 0-100
        
        return Seq([
            # Only operator can report usage
            Assert(Txn.sender() == App.globalGet(operator_wallet)),
            
            # Update data served
            App.globalPut(total_data_served,
                App.globalGet(total_data_served) + data_served
            ),
            
            # Update reputation based on uptime
            If(uptime_percentage >= Int(95),
                App.globalPut(hotspot_reputation,
                    Min(App.globalGet(hotspot_reputation) + Int(1), Int(100))
                )
            ).ElseIf(uptime_percentage < Int(80),
                App.globalPut(hotspot_reputation,
                    Max(App.globalGet(hotspot_reputation) - Int(2), Int(0))
                )
            ),
            
            Return(Int(1))
        ])
    
    @Subroutine(TealType.none)
    def claim_rewards_logic():
        return Seq([
            # Only operator can claim rewards
            Assert(Txn.sender() == App.globalGet(operator_wallet)),
            
            # Calculate reward based on reputation and data served
            reward_multiplier = App.globalGet(hotspot_reputation),
            base_reward = App.globalGet(total_data_served) * Int(100),  # 100 microALGO per MB
            total_reward = base_reward * reward_multiplier / Int(100),
            
            # Transfer reward (this would be implemented with an inner transaction)
            # For now, we'll just update the earnings
            App.globalPut(total_earnings,
                App.globalGet(total_earnings) + total_reward
            ),
            
            # Reset data served counter after claiming
            App.globalPut(total_data_served, Int(0)),
            
            Return(Int(1))
        ])
    
    program = Cond(
        [Txn.application_id() == Int(0), Return(Int(1))],  # Creation
        
        [Txn.on_completion() == OnCall.DeleteApplication, 
         Return(Txn.sender() == App.globalGet(operator_wallet))],  # Only operator can delete
        
        [Txn.on_completion() == OnCall.OptIn, Return(Int(1))],  # Users can opt in
        
        [Txn.on_completion() == OnCall.NoOp, Cond(
            [Txn.application_args[0] == register_hotspot, register_hotspot_logic()],
            [Txn.application_args[0] == make_payment, make_payment_logic()],
            [Txn.application_args[0] == report_usage, report_usage_logic()],
            [Txn.application_args[0] == claim_rewards, claim_rewards_logic()],
            [Txn.application_args[0] == get_stats, Return(Int(1))]  # Read-only
        )]
    )
    
    return program

def clear_state_program():
    return Return(Int(1))

if __name__ == "__main__":
    with open("hotspot_depin_approval.teal", "w") as f:
        compiled = compileTeal(approval_program(), mode=Mode.Application, version=8)
        f.write(compiled)
    
    with open("hotspot_depin_clear_state.teal", "w") as f:
        compiled = compileTeal(clear_state_program(), mode=Mode.Application, version=8)
        f.write(compiled)