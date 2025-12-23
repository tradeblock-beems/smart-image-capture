# Product Analysis by MPN

This script provides comprehensive product analytics by taking a manufacturer part number (MPN) as input and returning key market metrics.

## Features

The script analyzes products and returns:

- **Product Information**: ID, name, and Tradeblock URL
- **Current Market Data**: Total in closets (OPEN_FOR_TRADE) and total on wishlists  
- **Active Offers**: Public offers to GET and TRADE AWAY the product
- **Recent Activity**: Offers created (7 days) and trades completed (30 days)
- **Market Insights**: Demand/supply ratio and market trend assessment

## Usage

### Command Line

```bash
# Basic usage with formatted report
python3 product_analysis_by_mpn.py "555088 161"

# JSON output for programmatic integration
python3 product_analysis_by_mpn.py "555088 161" --json
```

### Python Import

```python
from product_analysis_by_mpn import analyze_product_by_mpn, print_analysis_report

# Analyze a product
analysis = analyze_product_by_mpn("555088 161")

# Print formatted report
print_analysis_report(analysis)

# Or access data programmatically
print(f"Total inventory: {analysis['total_in_closets']}")
```

## MPN Format Handling

The script automatically handles various MPN formats:

- **Exact match**: `555088 161`
- **Dash format**: `555088-161` (converted to space format)
- **Suffix variations**: `555088-161C` (trailing letters removed)

## Example Output

```
📈 PRODUCT ANALYSIS COMPLETE
============================================================
Product: Air Jordan 1 Retro High OG 'Heritage'
MPN: 555088 161
Product ID: 4d9976c3-d81d-4842-8276-957c9e879a59
URL: https://tradeblock.us/product/4d9976c3-d81d-4842-8276-957c9e879a59

📊 CURRENT MARKET DATA
----------------------------------------
💼 Total in closets (OPEN_FOR_TRADE): 5,038
❤️  Total on wishlists: 1,102

🤝 ACTIVE OFFERS
----------------------------------------
📥 Offers to GET this product: 24
📤 Offers to TRADE AWAY this product: 1

📈 RECENT ACTIVITY
----------------------------------------
🔥 Offers created (past 7 days): 5
✅ Trades completed (past 30 days): 0

💡 MARKET INSIGHTS
----------------------------------------
📊 Total Demand: 1,103 (wishlist + requests)
📦 Total Supply: 5,062 (closets + offers)
⚖️  Demand/Supply Ratio: 0.22
📉 LOW DEMAND - Abundant supply vs demand
```

## Technical Implementation

### Query Patterns Used

The script leverages proven query-building-blocks patterns:

1. **MPN Lookup** (#27): Product lookup by style code with format variations
2. **Inventory Count** (#23): Variant-specific inventory counting with user filtering
3. **Wishlist Analytics**: Enhanced pattern for wishlist counting
4. **Offer Analysis**: Custom patterns using `offer_item_owner` for direction detection
5. **Activity Metrics** (#9): Recent offers and validated trades

### Database Schema Notes

- **Products**: MPN stored in `mpn` field, not `style_code`
- **Offers**: Uses `offer_item_owner` ('CREATOR'/'RECEIVER') to determine direction
- **Trades**: `validation_passed_date IS NOT NULL` indicates completed trades
- **Active Users**: All queries filter `users.deleted_at = 0` for accuracy

## Dependencies

- `sql_utils`: Database query execution
- `graphql_utils`: Hasura GraphQL queries for MPN lookup
- `config`: Database credentials and configuration

## Error Handling

- **MPN Not Found**: Returns error message with attempted variations
- **Database Errors**: Graceful error handling with 0 defaults
- **Missing Data**: Safe null handling throughout all queries