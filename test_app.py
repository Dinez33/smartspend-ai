import os
import sys
import json
from dotenv import load_dotenv

# Load dotenv configurations
load_dotenv()

# Configure standard streams to use UTF-8 to prevent encoding errors on Windows
if sys.platform.startswith("win"):
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure the app package is accessible to imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.parser import Transaction, ParsedStatement
from app.ai_analyst import StatementSummary, Anomaly, IndianInsights

def test_models():
    """
    Verify structural validity of Pydantic data schemas.
    """
    print("--------------------------------------------------")
    print("1. Running local validation of transaction schemas...")
    try:
        tx = Transaction(
            date="2026-06-17",
            description="ZOMATO GPAY TRANSFER",
            amount=299.00,
            type="debit",
            mode="UPI",
            category="Food & Dining"
        )
        assert tx.amount == 299.00
        assert tx.type == "debit"
        print("[PASS] Transaction schema validated.")
        
        summary = StatementSummary(
            total_debit=1500.00,
            total_credit=20000.00,
            net_savings=18500.00,
            savings_rate=92.5,
            category_breakdown=[
                {"category": "Food & Dining", "amount": 299.00, "percentage": 19.93}
            ],
            anomalies=[
                Anomaly(
                    date="2026-06-15",
                    description="Unknown UPI Transfer",
                    amount=1000.00,
                    reason="Transferred at 2:30 AM",
                    severity="medium"
                )
            ],
            indian_insights=IndianInsights(
                tapri_chai_count=5,
                tapri_chai_total=60.00,
                food_delivery_total=299.00,
                grocery_app_total=0.00,
                investment_total=5000.00,
                witty_remark="Sharma ji's son saves 95%. Try harder!",
                financial_tip="Prepare tea at home to save ₹60 per week."
            )
        )
        assert summary.savings_rate == 92.5
        assert len(summary.anomalies) == 1
        print("[PASS] StatementSummary insights schema validated.")
        print("[PASS] All structural validations passed successfully!")
    except Exception as e:
        print(f"[FAIL] Schema validation failed: {str(e)}")
        sys.exit(1)

def test_groq_integration():
    """
    Runs a live endpoint check if the Groq API Key is available in the environment/dotenv.
    """
    print("--------------------------------------------------")
    print("2. Checking live Groq API integration...")
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key or api_key == "your_groq_api_key_here":
        print("[INFO] GROQ_API_KEY environment variable is NOT set.")
        print("  Skipping live Groq API integration check.")
        print("  (Add your key to the .env file to test live document parsing and analysis).")
        return
        
    print("[INFO] GROQ_API_KEY detected. Initiating parsing prompt integration test...")
    from app.parser import parse_statement_with_groq, get_groq_client
    
    mock_statement = """
    ICICI BANK STATEMENT
    Statement Period: 01-05-2026 to 15-05-2026
    Date        Description                   Withdrawals (Dr)   Deposits (Cr)
    02-05-2026  ZOMATO*GPAY                   185.00
    04-05-2026  CHAI POINT                    40.00
    08-05-2026  SALARY RECPT DIRECT           55000.00
    12-05-2026  ZERODHA FUNDING               5000.00
    14-05-2026  JIO BILL RECHARGE             499.00
    """
    
    try:
        client = get_groq_client()
        print("Sending statement to Groq Llama-3.3-70b...")
        parsed_data = parse_statement_with_groq(mock_statement, client)
        
        print(f"[PASS] Groq parsed {len(parsed_data.transactions)} transactions:")
        for tx in parsed_data.transactions:
            print(f"   - {tx.date} | {tx.description} ({tx.category}) | {tx.type.upper()} | ₹{tx.amount}")
            
        print("\nSending transactions to AI Analyst...")
        from app.ai_analyst import analyze_transactions
        analysis = analyze_transactions(parsed_data.transactions, client)
        
        print("[PASS] AI analysis complete!")
        print(f"   Inflow: ₹{analysis.total_credit} | Outflow: ₹{analysis.total_debit}")
        print(f"   Chai Payments count: {analysis.indian_insights.tapri_chai_count}")
        print(f"   Desi Parent Advice: \"{analysis.indian_insights.witty_remark}\"")
        
    except Exception as e:
        print(f"[FAIL] Groq API integration test failed: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    test_models()
    test_groq_integration()
    print("--------------------------------------------------")
    print("All tests run successfully!")
