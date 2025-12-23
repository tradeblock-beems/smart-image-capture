#!/usr/bin/env python3
"""
Quick script to get product information by ID
"""

import sys
from pathlib import Path
import requests

# Add the parent directory to path for imports  
sys.path.insert(0, str(Path(__file__).parent))

from config import get_secret

def execute_graphql_query(query, variables=None):
    """Execute GraphQL query using the same pattern as other scripts"""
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

def get_product_info_by_id(product_id):
    """
    Query Tradeblock database to get product information by ID
    
    Args:
        product_id (str): Product UUID
        
    Returns:
        dict: Product information including name and mpn (style code)
    """
    print(f"🔍 Looking up product info for ID: '{product_id}'")
    
    # GraphQL query to find product by ID
    query = """
    query GetProductByID($productId: uuid!) {
        products(where: {id: {_eq: $productId}}, limit: 1) {
            id
            name
            mpn
            release_date
            retail_price
        }
    }
    """
    
    variables = {"productId": product_id}
    
    try:
        result = execute_graphql_query(query, variables)
        
        if not result or "data" not in result:
            print(f"❌ Failed to execute query for product ID: {product_id}")
            return None
            
        if "errors" in result:
            print(f"❌ GraphQL errors:")
            for error in result["errors"]:
                print(f"   - {error.get('message', 'Unknown error')}")
            return None
            
        products = result["data"]["products"]
        
        if not products:
            print(f"❌ No product found with ID: {product_id}")
            return None
        
        # Get the product
        product = products[0]
        product_id = product.get("id")
        product_name = product.get("name", "Unknown Product")
        mpn = product.get("mpn", "No MPN")
        
        print(f"✅ Found product: '{product_name}'")
        print(f"   Product ID: {product_id}")
        print(f"   Style Code (MPN): '{mpn}'")
        print(f"   Release Date: {product.get('release_date', 'N/A')}")
        print(f"   Retail Price: ${product.get('retail_price', 'N/A')}")
        
        return product
        
    except Exception as e:
        print(f"❌ Error querying product: {e}")
        return None

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python get_product_info.py <product_id>")
        sys.exit(1)
    
    product_id = sys.argv[1]
    product_info = get_product_info_by_id(product_id)
    
    if product_info:
        print("\n" + "="*60)
        print("PRODUCT INFORMATION")
        print("="*60)
        print(f"Product Name: {product_info['name']}")
        print(f"Style Code: {product_info['mpn']}")
        print(f"Product ID: {product_info['id']}")
        print(f"Release Date: {product_info.get('release_date', 'N/A')}")
        print(f"Retail Price: ${product_info.get('retail_price', 'N/A')}")
    else:
        print("Failed to retrieve product information.")
        sys.exit(1)
