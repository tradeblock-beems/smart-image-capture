#!/usr/bin/env python3
"""
Quick script to verify price updates were successful
"""

import sys
from pathlib import Path

# Add the parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent))

from config import get_secret
import requests

def execute_graphql_query(query, variables=None):
    """Execute GraphQL query"""
    graphql_endpoint = get_secret("GRAPHQL_ENDPOINT")
    graphql_api_key = get_secret("GRAPHQL_API_KEY")
    
    headers = {
        "Content-Type": "application/json",
        "X-Hasura-Admin-Secret": graphql_api_key
    }
    
    payload = {
        "query": query,
        "variables": variables or {}
    }
    
    try:
        response = requests.post(graphql_endpoint, json=payload, headers=headers)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error executing GraphQL query: {e}")
        return None

def check_variant_prices(product_id):
    """Check variant prices for a product"""
    print(f"🔍 Checking variant prices for product: {product_id}")
    
    query = """
    query GetVariantPrices($productId: uuid!) {
        product_variants(where: {product_id: {_eq: $productId}}) {
            id
            index_cache
            min_market_price
            max_market_price
        }
    }
    """
    
    variables = {"productId": product_id}
    
    result = execute_graphql_query(query, variables)
    
    if not result:
        print("❌ No result from GraphQL query")
        return
    
    if "errors" in result:
        print("❌ GraphQL errors:")
        for error in result["errors"]:
            print(f"   - {error.get('message', 'Unknown error')}")
        return
    
    if "data" not in result:
        print("❌ No data in result")
        print(f"Result: {result}")
        return
    
    variants = result["data"]["product_variants"]
    
    print(f"\n📊 Found {len(variants)} variants:")
    print("Size    | Min Price | Max Price")
    print("-" * 35)
    
    for variant in variants:
        # Extract size from index_cache
        index_cache = variant.get("index_cache", {})
        if isinstance(index_cache, dict):
            size = index_cache.get("mens_size", "N/A")
        else:
            size = "N/A"
            
        min_price = variant.get("min_market_price")
        max_price = variant.get("max_market_price")
        
        if min_price is not None:
            min_price = f"${min_price:.0f}"
        else:
            min_price = "None"
            
        if max_price is not None:
            max_price = f"${max_price:.0f}"
        else:
            max_price = "None"
            
        print(f"{size:>6} | {min_price:>9} | {max_price:>9}")

if __name__ == "__main__":
    product_id = "dafb5a29-fa22-4d39-8ccd-871afb7a0976"
    check_variant_prices(product_id)
