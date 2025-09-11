"""
AlgoFi DePIN Bandwidth Marketplace Smart Contract
Comprehensive contract for decentralized bandwidth sharing with revenue tracking
"""

from pyteal import *

def bandwidth_marketplace_contract():
    """
    Comprehensive DePIN Bandwidth Marketplace Contract
    Features: Operator registration, revenue tracking, service guarantees, staking, reputation system
    Primary Use: Revenue tracking for ESP32 hotspot operators
    """
    
    # Global State Keys
    total_operators = Bytes("total_ops")
    total_revenue = Bytes("total_rev")
    contract_owner = Bytes("owner")
    platform_fee_rate = Bytes("fee_rate")  # Basis points (100 = 1%)
    min_stake_amount = Bytes("min_stake")
    
    # Operator State Keys (per operator address)
    operator_revenue = Bytes("op_rev")
    operator_sessions = Bytes("op_sessions")
    operator_data_served = Bytes("op_data")
    operator_uptime = Bytes("op_uptime")
    operator_stake = Bytes("op_stake")
    operator_rating = Bytes("op_rating")
    operator_active = Bytes("op_active")
    operator_wallet = Bytes("op_wallet")
    
    # Service State Keys
    service_price = Bytes("svc_price")
    service_duration = Bytes("svc_duration")
    service_data_limit = Bytes("svc_data")
    
    # Initialize the contract
    @Subroutine(TealType.none)
    def initialize():
        return Seq([
            App.globalPut(contract_owner, Txn.sender()),
            App.globalPut(total_operators, Int(0)),
            App.globalPut(total_revenue, Int(0)),
            App.globalPut(platform_fee_rate, Int(500)),  # 5% platform fee
            App.globalPut(min_stake_amount, Int(1000000)),  # 1 ALGO minimum stake
            Return(Int(1))
        ])
    
    # Register a new hotspot operator
    @Subroutine(TealType.none)
    def register_operator(operator_addr, wallet_addr, stake_amount):
        return Seq([
            # Verify minimum stake
            Assert(stake_amount >= App.globalGet(min_stake_amount)),
            
            # Check if operator is already registered
            Assert(App.localGet(operator_addr, operator_active) == Int(0)),
            
            # Initialize operator data
            App.localPut(operator_addr, operator_active, Int(1)),
            App.localPut(operator_addr, operator_wallet, wallet_addr),
            App.localPut(operator_addr, operator_stake, stake_amount),
            App.localPut(operator_addr, operator_revenue, Int(0)),
            App.localPut(operator_addr, operator_sessions, Int(0)),
            App.localPut(operator_addr, operator_data_served, Int(0)),
            App.localPut(operator_addr, operator_uptime, Int(0)),
            App.localPut(operator_addr, operator_rating, Int(5000)),  # 5.0 rating (scaled by 1000)
            
            # Update global counters
            App.globalPut(total_operators, App.globalGet(total_operators) + Int(1)),
            
            Return(Int(1))
        ])
    
    # Track revenue for an operator (PRIMARY FUNCTION WE'LL USE)
    @Subroutine(TealType.none)
    def track_revenue(operator_addr, revenue_amount, session_count, data_served_mb):
        return Seq([
            # Verify operator is registered and active
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            
            # Update operator statistics
            App.localPut(operator_addr, operator_revenue, 
                        App.localGet(operator_addr, operator_revenue) + revenue_amount),
            App.localPut(operator_addr, operator_sessions,
                        App.localGet(operator_addr, operator_sessions) + session_count),
            App.localPut(operator_addr, operator_data_served,
                        App.localGet(operator_addr, operator_data_served) + data_served_mb),
            
            # Update global total revenue
            App.globalPut(total_revenue, App.globalGet(total_revenue) + revenue_amount),
            
            Return(Int(1))
        ])
    
    # Update operator uptime (percentage)
    @Subroutine(TealType.none)
    def update_uptime(operator_addr, uptime_percent):
        return Seq([
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            Assert(uptime_percent >= Int(0)),
            Assert(uptime_percent <= Int(10000)),  # 100.00% scaled by 100
            
            App.localPut(operator_addr, operator_uptime, uptime_percent),
            
            Return(Int(1))
        ])
    
    # Create service offering
    @Subroutine(TealType.none)
    def create_service(operator_addr, price_micro_algo, duration_minutes, data_limit_mb):
        return Seq([
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            Assert(price_micro_algo > Int(0)),
            Assert(duration_minutes > Int(0)),
            Assert(data_limit_mb > Int(0)),
            
            App.localPut(operator_addr, service_price, price_micro_algo),
            App.localPut(operator_addr, service_duration, duration_minutes),
            App.localPut(operator_addr, service_data_limit, data_limit_mb),
            
            Return(Int(1))
        ])
    
    # Purchase service (escrow payment)
    @Subroutine(TealType.none)
    def purchase_service(operator_addr, user_addr, payment_amount):
        platform_fee = payment_amount * App.globalGet(platform_fee_rate) / Int(10000)
        operator_payment = payment_amount - platform_fee
        
        return Seq([
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            Assert(payment_amount >= App.localGet(operator_addr, service_price)),
            
            # This would handle escrow in a real implementation
            # For now, just track the revenue
            Seq([
                track_revenue(operator_addr, operator_payment, Int(1), 
                            App.localGet(operator_addr, service_data_limit)),
            ]),
            
            Return(Int(1))
        ])
    
    # Update operator rating
    @Subroutine(TealType.none)
    def update_rating(operator_addr, new_rating):
        return Seq([
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            Assert(new_rating >= Int(1000)),  # 1.0 minimum
            Assert(new_rating <= Int(5000)),  # 5.0 maximum
            
            App.localPut(operator_addr, operator_rating, new_rating),
            
            Return(Int(1))
        ])
    
    # Withdraw operator earnings
    @Subroutine(TealType.none)
    def withdraw_earnings(operator_addr, amount):
        return Seq([
            Assert(App.localGet(operator_addr, operator_active) == Int(1)),
            Assert(amount <= App.localGet(operator_addr, operator_revenue)),
            Assert(Txn.sender() == operator_addr),
            
            # Reduce operator revenue
            App.localPut(operator_addr, operator_revenue,
                        App.localGet(operator_addr, operator_revenue) - amount),
            
            # Transfer ALGO to operator (would be implemented with inner transactions)
            Return(Int(1))
        ])
    
    # Emergency pause/unpause operator
    @Subroutine(TealType.none)
    def toggle_operator_status(operator_addr, active_status):
        return Seq([
            Assert(Txn.sender() == App.globalGet(contract_owner)),
            
            App.localPut(operator_addr, operator_active, active_status),
            
            Return(Int(1))
        ])
    
    # Get operator statistics (read-only)
    @Subroutine(TealType.uint64)
    def get_operator_revenue(operator_addr):
        return App.localGet(operator_addr, operator_revenue)
    
    @Subroutine(TealType.uint64)
    def get_operator_sessions(operator_addr):
        return App.localGet(operator_addr, operator_sessions)
    
    @Subroutine(TealType.uint64)  
    def get_total_network_revenue():
        return App.globalGet(total_revenue)
    
    # Main contract logic
    program = Cond(
        # Initialize the contract
        [Txn.application_id() == Int(0), initialize()],
        
        # Application calls
        [Txn.on_completion() == OnComplete.NoOp, 
         Cond(
            # Register new operator
            [Txn.application_args[0] == Bytes("register"),
             register_operator(
                 Txn.accounts[1],  # operator address
                 Txn.application_args[1],  # wallet address  
                 Btoi(Txn.application_args[2])  # stake amount
             )],
            
            # Track revenue (PRIMARY FUNCTION)
            [Txn.application_args[0] == Bytes("track_revenue"),
             track_revenue(
                 Txn.accounts[1],  # operator address
                 Btoi(Txn.application_args[1]),  # revenue amount
                 Btoi(Txn.application_args[2]),  # session count
                 Btoi(Txn.application_args[3])   # data served MB
             )],
            
            # Update uptime
            [Txn.application_args[0] == Bytes("update_uptime"),
             update_uptime(
                 Txn.accounts[1],
                 Btoi(Txn.application_args[1])
             )],
            
            # Create service
            [Txn.application_args[0] == Bytes("create_service"),
             create_service(
                 Txn.accounts[1],
                 Btoi(Txn.application_args[1]),
                 Btoi(Txn.application_args[2]),
                 Btoi(Txn.application_args[3])
             )],
            
            # Purchase service
            [Txn.application_args[0] == Bytes("purchase"),
             purchase_service(
                 Txn.accounts[1],
                 Txn.accounts[2], 
                 Btoi(Txn.application_args[1])
             )],
            
            # Update rating
            [Txn.application_args[0] == Bytes("update_rating"),
             update_rating(
                 Txn.accounts[1],
                 Btoi(Txn.application_args[1])
             )],
            
            # Withdraw earnings
            [Txn.application_args[0] == Bytes("withdraw"),
             withdraw_earnings(
                 Txn.accounts[1],
                 Btoi(Txn.application_args[1])
             )],
            
            # Admin functions
            [Txn.application_args[0] == Bytes("toggle_status"),
             toggle_operator_status(
                 Txn.accounts[1],
                 Btoi(Txn.application_args[1])
             )],
            
            # Default case
            [Int(1), Return(Int(0))]
         )],
        
        # Opt-in to use local storage
        [Txn.on_completion() == OnComplete.OptIn, Return(Int(1))],
        
        # Close out (remove local storage)
        [Txn.on_completion() == OnComplete.CloseOut, Return(Int(1))],
        
        # Update application (only owner)
        [Txn.on_completion() == OnComplete.UpdateApplication, 
         Return(Txn.sender() == App.globalGet(contract_owner))],
        
        # Delete application (only owner)
        [Txn.on_completion() == OnComplete.DeleteApplication,
         Return(Txn.sender() == App.globalGet(contract_owner))],
        
        # Default case - reject all other calls
        [Int(1), Return(Int(0))]
    )
    
    return program

def clear_state_program():
    """
    Clear state program - allows users to remove local state
    """
    return Return(Int(1))

if __name__ == "__main__":
    # Compile the contract
    approval_program = bandwidth_marketplace_contract()
    clear_program = clear_state_program()
    
    # Print the TEAL code
    print("=== APPROVAL PROGRAM ===")
    print(compileTeal(approval_program, Mode.Application, version=8))
    print("\n=== CLEAR STATE PROGRAM ===") 
    print(compileTeal(clear_program, Mode.Application, version=8))