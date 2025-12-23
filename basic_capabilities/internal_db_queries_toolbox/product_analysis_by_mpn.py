"""
Product Analysis by MPN Script

This script takes a manufacturer part number (MPN) as input and provides comprehensive
product analytics including inventory, wishlist, offer, and trading data.

Uses proven patterns from query-building-blocks.md for accurate, efficient queries.
"""

import os
import sys
from typing import Dict, Any, Optional, List

# Add the project root to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from basic_capabilities.internal_db_queries_toolbox.sql_utils import execute_query
from basic_capabilities.internal_db_queries_toolbox.graphql_utils import execute_graphql_query


def get_product_id_by_mpn(mpn: str) -> Optional[str]:
    """
    Lookup product by MPN with variation handling.
    
    Based on building block #27 "Product Lookup by Style Code (MPN)" with fallback 
    pattern matching for style code variations from external sources.
    
    Args:
        mpn (str): Manufacturer part number / style code
        
    Returns:
        str: Product ID if found, None otherwise
    """
    if not mpn:
        return None
    
    # Try multiple variations of the MPN to handle format inconsistencies
    mpn_variations = [
        mpn.strip(),                    # Exact match
        mpn.strip().replace('-', ' '),  # Convert dash format to space format
        mpn.strip().rstrip('C'),        # Remove trailing C suffix
        mpn.strip().rstrip('0')         # Remove trailing 0 suffix
    ]
    
    # Remove duplicates while preserving order
    mpn_variations = list(dict.fromkeys(mpn_variations))
    
    for variation in mpn_variations:
        query = """
        query GetProductByMPN($mpn: String!) {
            products(where: {mpn: {_eq: $mpn}}, limit: 1) {
                id
                name
                mpn
            }
        }
        """
        
        try:
            result = execute_graphql_query(query, {"mpn": variation})
            
            if result and result.get('data', {}).get('products'):
                product = result['data']['products'][0]
                print(f"✅ Found product via MPN variation: '{variation}'")
                return product.get('id')
        except Exception as e:
            print(f"Warning: GraphQL query failed for variation '{variation}': {e}")
            continue
    
    print(f"❌ No product found for MPN: {mpn}")
    return None


def get_product_basic_info(product_id: str) -> Dict[str, Any]:
    """
    Gets basic product information including name and MPN.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Dictionary with product_id, name, mpn, and product_url
    """
    query = """
    SELECT 
        id as product_id,
        name as product_name,
        mpn
    FROM products
    WHERE id = %(product_id)s
    """
    
    result = execute_query(query, {'product_id': product_id})
    if not result:
        return {}
    
    product_data = result[0]
    product_data['product_url'] = f"https://tradeblock.us/product/{product_id}"
    
    return product_data


def get_product_inventory_count(product_id: str) -> int:
    """
    Gets total available inventory count for all variants of a product.
    
    Enhanced version of building block #23 "Variant-Specific Inventory Count"
    that aggregates across all product variants and ensures accuracy by filtering
    out inventory from deleted/inactive users.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of OPEN_FOR_TRADE inventory items from active users
    """
    query = """
    SELECT COUNT(*) as inventory_count
    FROM inventory_items ii
    JOIN users u ON ii.user_id = u.id
    JOIN product_variants pv ON ii.product_variant_id = pv.id
    WHERE pv.product_id = %(product_id)s
    AND ii.status = 'OPEN_FOR_TRADE'
    AND u.deleted_at = 0
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['inventory_count'] if result else 0


def get_product_wishlist_count(product_id: str) -> int:
    """
    Gets total wishlist count for all variants of a product.
    
    Enhanced version adapted from building block #23 pattern that aggregates 
    across all product variants and ensures accuracy by filtering out wishlist 
    items from deleted/inactive users.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of active wishlist items from active users
    """
    query = """
    SELECT COUNT(*) as wishlist_count
    FROM wishlist_items wi
    JOIN users u ON wi.user_id = u.id
    JOIN product_variants pv ON wi.product_variant_id = pv.id
    WHERE pv.product_id = %(product_id)s
    AND wi.deleted_at = 0
    AND u.deleted_at = 0
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['wishlist_count'] if result else 0


def get_product_offers_to_get(product_id: str) -> int:
    """
    Gets count of current public offers where this product is being GIVEN away.
    
    These are offers where other users are offering to give away this product,
    meaning someone could potentially get this product by accepting these offers.
    
    Based on building block patterns with enhanced filtering for current offers only.
    Uses offer_item_owner = 'CREATOR' to identify items the creator is giving away.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of active offers where this product is being given
    """
    query = """
    SELECT COUNT(DISTINCT o.id) as offers_to_get_count
    FROM offers o
    JOIN offer_items oi ON o.id = oi.offer_id
    JOIN product_variants pv ON oi.product_variant_id = pv.id
    JOIN users u ON o.creator_user_id = u.id
    WHERE pv.product_id = %(product_id)s
    AND o.offer_status IN ('OPEN', 'PENDING')  -- Only active offers
    AND o.deleted_at = 0                       -- Not deleted
    AND u.deleted_at = 0                       -- From active users
    AND oi.offer_item_owner = 'CREATOR'        -- Items the creator is giving away
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['offers_to_get_count'] if result else 0


def get_product_offers_to_trade_away(product_id: str) -> int:
    """
    Gets count of current public offers where this product is being REQUESTED.
    
    These are offers where other users are requesting this product,
    meaning someone could potentially trade away this product to fulfill these offers.
    
    Based on building block patterns with enhanced filtering for current offers only.
    Uses offer_item_owner = 'RECEIVER' to identify items the receiver is giving away (i.e., creator wants).
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of active offers where this product is being requested
    """
    query = """
    SELECT COUNT(DISTINCT o.id) as offers_to_trade_away_count
    FROM offers o
    JOIN offer_items oi ON o.id = oi.offer_id
    JOIN product_variants pv ON oi.product_variant_id = pv.id
    JOIN users u ON o.creator_user_id = u.id
    WHERE pv.product_id = %(product_id)s
    AND o.offer_status IN ('OPEN', 'PENDING')  -- Only active offers
    AND o.deleted_at = 0                       -- Not deleted
    AND u.deleted_at = 0                       -- From active users
    AND oi.offer_item_owner = 'RECEIVER'       -- Items the receiver is giving (creator wants)
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['offers_to_trade_away_count'] if result else 0


def get_product_offers_7d(product_id: str) -> int:
    """
    Gets count of offers created in the past 7 days involving this product.
    
    Based on building block #9 "Product Details with Recent Statistics" with
    7-day lookback period for offer activity.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of offers created in past 7 days
    """
    query = """
    SELECT COUNT(DISTINCT oi.offer_id) as offers_7d_count
    FROM offer_items oi
    JOIN offers o ON oi.offer_id = o.id
    JOIN product_variants pv ON oi.product_variant_id = pv.id
    WHERE pv.product_id = %(product_id)s
    AND o.created_at >= NOW() - INTERVAL '7 days'
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['offers_7d_count'] if result else 0


def get_product_trades_30d(product_id: str) -> int:
    """
    Gets count of validated trades in the past 30 days involving this product.
    
    Based on building block #9 "Product Details with Recent Statistics" with
    30-day lookback period for trade validation data.
    
    Uses validation_passed_date IS NOT NULL as the definitive trade completion
    indicator per building block #5 "Recently Validated Traders" pattern.
    
    Args:
        product_id: UUID of the product
        
    Returns:
        Integer count of validated trades in past 30 days
    """
    query = """
    SELECT COUNT(DISTINCT t.id) as trades_30d_count
    FROM trades t
    JOIN offers o ON t.offer_id = o.id
    JOIN offer_items oi ON o.id = oi.offer_id
    JOIN product_variants pv ON oi.product_variant_id = pv.id
    WHERE pv.product_id = %(product_id)s
    AND t.validation_passed_date IS NOT NULL
    AND t.validation_passed_date >= NOW() - INTERVAL '30 days'
    """
    
    result = execute_query(query, {'product_id': product_id})
    return result[0]['trades_30d_count'] if result else 0


def analyze_product_by_mpn(mpn: str) -> Dict[str, Any]:
    """
    Comprehensive product analysis by MPN.
    
    Combines all product metrics into a single analysis report.
    Uses efficient, proven query patterns from building blocks.
    
    Args:
        mpn: Manufacturer part number / style code
        
    Returns:
        Dictionary with all requested product metrics
    """
    print(f"🔍 Analyzing product with MPN: {mpn}")
    print("=" * 60)
    
    # Step 1: Get product ID from MPN
    product_id = get_product_id_by_mpn(mpn)
    if not product_id:
        return {
            'error': f'No product found for MPN: {mpn}',
            'mpn': mpn
        }
    
    # Step 2: Get basic product info
    basic_info = get_product_basic_info(product_id)
    if not basic_info:
        return {
            'error': f'Product data not found for ID: {product_id}',
            'mpn': mpn,
            'product_id': product_id
        }
    
    print(f"📋 Product: {basic_info['product_name']}")
    print(f"🆔 Product ID: {product_id}")
    print(f"🔗 Product URL: {basic_info['product_url']}")
    print()
    
    # Step 3: Gather all metrics efficiently
    print("📊 Gathering metrics...")
    
    analysis = {
        'mpn': mpn,
        'product_id': product_id,
        'product_name': basic_info['product_name'],
        'product_url': basic_info['product_url'],
        'total_in_closets': get_product_inventory_count(product_id),
        'total_on_wishlists': get_product_wishlist_count(product_id),
        'offers_to_get': get_product_offers_to_get(product_id),
        'offers_to_trade_away': get_product_offers_to_trade_away(product_id),
        'offers_7d': get_product_offers_7d(product_id),
        'trades_30d': get_product_trades_30d(product_id)
    }
    
    return analysis


def print_analysis_report(analysis: Dict[str, Any]) -> None:
    """
    Prints a formatted analysis report.
    
    Args:
        analysis: Dictionary containing analysis results
    """
    if 'error' in analysis:
        print(f"❌ Error: {analysis['error']}")
        return
    
    print("📈 PRODUCT ANALYSIS COMPLETE")
    print("=" * 60)
    print(f"Product: {analysis['product_name']}")
    print(f"MPN: {analysis['mpn']}")
    print(f"Product ID: {analysis['product_id']}")
    print(f"URL: {analysis['product_url']}")
    print()
    
    print("📊 CURRENT MARKET DATA")
    print("-" * 40)
    print(f"💼 Total in closets (OPEN_FOR_TRADE): {analysis['total_in_closets']:,}")
    print(f"❤️  Total on wishlists: {analysis['total_on_wishlists']:,}")
    print()
    
    print("🤝 ACTIVE OFFERS")
    print("-" * 40)
    print(f"📥 Offers to GET this product: {analysis['offers_to_get']:,}")
    print(f"📤 Offers to TRADE AWAY this product: {analysis['offers_to_trade_away']:,}")
    print()
    
    print("📈 RECENT ACTIVITY")
    print("-" * 40)
    print(f"🔥 Offers created (past 7 days): {analysis['offers_7d']:,}")
    print(f"✅ Trades completed (past 30 days): {analysis['trades_30d']:,}")
    print()
    
    # Calculate some insights
    total_demand = analysis['total_on_wishlists'] + analysis['offers_to_trade_away']
    total_supply = analysis['total_in_closets'] + analysis['offers_to_get']
    
    print("💡 MARKET INSIGHTS")
    print("-" * 40)
    print(f"📊 Total Demand: {total_demand:,} (wishlist + requests)")
    print(f"📦 Total Supply: {total_supply:,} (closets + offers)")
    
    if total_supply > 0:
        demand_ratio = total_demand / total_supply
        print(f"⚖️  Demand/Supply Ratio: {demand_ratio:.2f}")
        
        if demand_ratio > 2:
            print("🔥 HIGH DEMAND - Limited supply vs high demand")
        elif demand_ratio > 1:
            print("📈 MODERATE DEMAND - More demand than supply")
        elif demand_ratio < 0.5:
            print("📉 LOW DEMAND - Abundant supply vs demand")
        else:
            print("⚖️  BALANCED - Supply and demand roughly equal")
    else:
        print("❌ NO SUPPLY - No inventory or offers available")


def main():
    """
    Main execution function for command-line usage.
    """
    import argparse
    
    parser = argparse.ArgumentParser(description='Analyze product by MPN')
    parser.add_argument('mpn', help='Manufacturer Part Number (MPN) to analyze')
    parser.add_argument('--json', action='store_true', help='Output as JSON instead of formatted report')
    
    args = parser.parse_args()
    
    # Perform analysis
    analysis = analyze_product_by_mpn(args.mpn)
    
    if args.json:
        import json
        print(json.dumps(analysis, indent=2))
    else:
        print_analysis_report(analysis)


if __name__ == "__main__":
    main()