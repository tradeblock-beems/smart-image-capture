import requests
import os

from .config import (
    MAILJET_API_KEY,
    MAILJET_API_SECRET
)

BASE_URL = "https://api.mailjet.com/v3/REST"

def fetch_template_by_id(template_id: int):
    """
    Fetches a single email template from Mailjet by its ID.

    Args:
        template_id: The numeric ID of the template.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/template/{template_id}/detailcontent"
    
    try:
        response = requests.get(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET))
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error fetching template {template_id}: {e}")
        return None

def list_all_templates():
    """
    Lists all email templates in the Mailjet account.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/template"
    try:
        response = requests.get(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET))
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error listing templates: {e}")
        return None

def upload_template(name: str, author: str, purpose: str):
    """
    Uploads a new template to Mailjet.

    Args:
        name: The name of the new template.
        author: The author of the template.
        purpose: The purpose of the template (e.g., "marketing", "transactional").

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/template"
    headers = {
        'Content-Type': 'application/json'
    }
    data = {
        "Name": name,
        "Author": author,
        "EditMode": 1, # 1 for HTML editor
        "Purpose": purpose,
        "IsStarred": False,
        "ForRealTime": False
    }

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error uploading template '{name}': {e}")
        return None

def update_template_content(template_id: int, html_content: str, text_content: str = ""):
    """
    Updates the HTML and Text content of a Mailjet template.

    Args:
        template_id: The ID of the template to update.
        html_content: The HTML content to set as the 'Html-part'.
        text_content: The plain text content to set as the 'Text-part'.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/template/{template_id}/detailcontent"
    headers = {
        'Content-Type': 'application/json'
    }
    data = {
        "Html-part": html_content,
        "Text-part": text_content,
        "Headers": {}
    }

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error updating content for template {template_id}: {e}")
        return None

def create_campaign_draft(title: str, subject: str, sender_name: str, sender_email: str, list_id: int = None):
    """
    Creates a new draft campaign in Mailjet.

    Args:
        title: The internal title of the campaign.
        subject: The email subject line.
        sender_name: The name of the sender.
        sender_email: The email address of the sender.
        list_id: The ID of the contact list to send to. (Optional)

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/campaigndraft"
    headers = {
        'Content-Type': 'application/json'
    }
    data = {
        "Locale": "en_US",
        "SenderName": sender_name,
        "SenderEmail": sender_email,
        "Subject": subject,
        "Title": title,
    }

    if list_id:
        data["ContactsListID"] = list_id

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error creating campaign draft '{title}': {e}")
        return None

def get_campaign_draft(draft_id: int):
    """
    Retrieves the details of a specific campaign draft.

    Args:
        draft_id: The ID of the campaign draft to retrieve.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/campaigndraft/{draft_id}"
    try:
        response = requests.get(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET))
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error retrieving campaign draft {draft_id}: {e}")
        return None

def update_draft_content(draft_id: int, html_content: str, text_content: str = "This is a test."):
    """
    Updates the content of a campaign draft.

    Args:
        draft_id: The ID of the campaign draft.
        html_content: The full HTML content of the email.
        text_content: A plain text version of the email.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/campaigndraft/{draft_id}/detailcontent"
    headers = {'Content-Type': 'application/json'}
    data = {
        'Html-part': html_content,
        'Text-part': text_content
    }

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error updating content for draft {draft_id}: {e}")
        return None

def schedule_draft(draft_id: int, list_id: int, schedule_time_utc: str = None):
    """
    Schedules a campaign draft for a specific time or sends immediately.

    Args:
        draft_id: The ID of the campaign draft.
        list_id: The ID of the contact list to send to.
        schedule_time_utc: The delivery time in ISO 8601 UTC format (e.g., "2025-07-15T10:00:00Z").
                           If None, the campaign is sent immediately.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    if schedule_time_utc:
        endpoint = "schedule"
        data = {"Date": schedule_time_utc}
        action_desc = f"Scheduling draft {draft_id} for {schedule_time_utc}"
    else:
        endpoint = "send"
        # Conductor's Hypothesis: The key is 'ListID' for the send action, not 'ContactsListID'.
        data = {"ListID": list_id}
        action_desc = f"Sending draft {draft_id} immediately"

    url = f"{BASE_URL}/campaigndraft/{draft_id}/{endpoint}"
    headers = {'Content-Type': 'application/json'}
    
    print(action_desc)

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error with draft {draft_id} via /{endpoint}: {e}")
        print(f"-> Diagnostic: Failed with payload: {data}")
        return None

def get_contact_list_by_name(name: str):
    """
    Finds a contact list by its name.

    Args:
        name: The name of the contact list to find.

    Returns:
        The list object dictionary if found, otherwise None.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/contactslist"
    try:
        response = requests.get(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), params={'Name': name})
        response.raise_for_status()
        data = response.json()
        if data['Data']:
            return data['Data'][0] # Return the first list that matches
        return None
    except requests.exceptions.RequestException as e:
        print(f"Error finding contact list '{name}': {e}")
        return None

def create_contact_list(name: str):
    """
    Creates a new contact list.

    Args:
        name: The name for the new list.

    Returns:
        The new list object dictionary if successful, otherwise None.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/contactslist"
    headers = {'Content-Type': 'application/json'}
    data = {"Name": name, "IsDeleted": False}

    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        data = response.json()
        if data['Data']:
            return data['Data'][0]
        return None
    except requests.exceptions.RequestException as e:
        print(f"Error creating contact list '{name}': {e}")
        return None

def add_contacts_to_list(list_id: int, contacts_csv_data: str):
    """
    Adds or updates contacts in a list using the two-step CSV import process.

    Args:
        list_id: The ID of the contact list.
        contacts_csv_data: A string containing the raw CSV data.

    Returns:
        The API response for the import job, or None on error.
    """
    # Step 1: Upload CSV data to get a DataID
    data_id = _upload_csv_data(list_id, contacts_csv_data)
    if not data_id:
        print("Failed in step 1: CSV data upload.")
        return None

    # Step 2: Trigger the import job with the DataID
    return _trigger_csv_import(list_id, data_id)


def _upload_csv_data(list_id: int, csv_data: str):
    """Helper to upload raw CSV data."""
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured.")
        return None

    # This endpoint specifically uses the DATA API, not the REST API
    url = f"https://api.mailjet.com/v3/DATA/contactslist/{list_id}/CSVData/text:plain"
    headers = {'Content-Type': 'text/plain'}
    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, data=csv_data.encode('utf-8'))
        response.raise_for_status()
        response_json = response.json()
        print(f"Full response from DATA API: {response_json}") # Diagnostic print
        data_id = response_json.get('ID') # Correct key is 'ID', not 'DataID'
        print(f"Successfully uploaded CSV data. DataID: {data_id}")
        return data_id
    except requests.exceptions.RequestException as e:
        print(f"Error uploading CSV data to list {list_id}: {e}")
        return None

def _trigger_csv_import(list_id: int, data_id: int):
    """Helper to start the import job."""
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured.")
        return None
        
    url = f"{BASE_URL}/csvimport"
    headers = {'Content-Type': 'application/json'}
    data = {
        "ContactsListID": list_id,
        "DataID": data_id,
        "Method": "addforce",
        "ErrTreshold": 10
    }
    try:
        response = requests.post(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET), headers=headers, json=data)
        response.raise_for_status()
        print(f"Successfully triggered CSV import for list {list_id} with DataID {data_id}.")
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error triggering CSV import for list {list_id}: {e}")
        return None


def list_senders():
    """
    Lists all validated senders in Mailjet.

    Returns:
        A dictionary containing the API response data, or None if an error occurs.
    """
    if not MAILJET_API_KEY or not MAILJET_API_SECRET:
        print("Error: Mailjet API keys are not configured in the environment.")
        return None

    url = f"{BASE_URL}/sender"
    try:
        response = requests.get(url, auth=(MAILJET_API_KEY, MAILJET_API_SECRET))
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error listing senders: {e}")
        return None 