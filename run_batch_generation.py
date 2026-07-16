import os
import sys
import json
import time
from pathlib import Path
from dotenv import load_dotenv

# Setup workspace paths
workspace_root = Path(__file__).parent.resolve()
load_dotenv(workspace_root / ".env")
sys.path.append(str(workspace_root))

from video_prompt_generation.video_generation.pipeline import VideoPromptPipeline
from video_prompt_generation.video_generation.heygen.asset_manager import AssetManager

BRANDS_MAPPING = {
    "allbirds": "73bdf498787a",
    "asos": "b0a751f09b8d",
    "colourpop": "0fefed1718d8",
    "glossier": "795d132d6ae7",
    "huda beauty": "9ae59adbbd5b",
    "khaadi": "ad2c0e0a6d35",
    "mumzworld": "19087d526772",
    "namshi": "716ec400743b",
    "not on the high street": "d748e10b1a3d",
    "thegivingmovement": "7e1c7012bb28"
}

def run_with_retries(pipeline, history_id, campaign_blueprint, max_retries=6, initial_delay=5.0):
    delay = initial_delay
    for attempt in range(max_retries):
        try:
            result = pipeline.execute(history_id, campaign_blueprint)
            return result
        except Exception as e:
            err_str = str(e)
            print(f"      [WARN] Attempt {attempt + 1}/{max_retries} failed: {err_str}")
            if attempt < max_retries - 1:
                # If it's a transient API error, wait longer
                if any(term in err_str.upper() for term in ["503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED"]):
                    sleep_time = delay
                    print(f"      [INFO] Transient API error. Retrying in {sleep_time}s...")
                    time.sleep(sleep_time)
                    delay *= 2
                else:
                    # For format or validation errors, retry quickly
                    sleep_time = 2.0
                    print(f"      [INFO] Validation/format error. Retrying in {sleep_time}s...")
                    time.sleep(sleep_time)
                continue
            raise e
    raise Exception("Failed after maximum retries.")

def main():
    print("======================================================================")
    print("ADNOVA - Batch Commercial Video Script & Storyboard Generator")
    print("======================================================================")
    
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("[ERROR] GEMINI_API_KEY not found in env or .env file.")
        sys.exit(1)
        
    pipeline = VideoPromptPipeline(api_key=api_key)
    
    summary_path = workspace_root / "batch_generation_summary.json"
    results = {}
    if summary_path.exists():
        try:
            with open(summary_path, "r", encoding="utf-8") as sf:
                results = json.load(sf)
            print(f"Loaded existing summary report with {len(results)} entries.")
        except Exception as e:
            print(f"Could not load existing summary: {e}")
            results = {}
    
    for brand_key, history_id in BRANDS_MAPPING.items():
        # Map brand_key to standard capitalized brand name
        brand_display_name = brand_key.capitalize()
        if brand_key == "huda beauty":
            brand_display_name = "Huda Beauty"
        elif brand_key == "not on the high street":
            brand_display_name = "Not on The High Street"
            
        # Check if already successfully generated
        if results.get(brand_display_name, {}).get("status") == "SUCCESS":
            print(f"\n---> Skipping Brand: {brand_display_name} (Already Succeeded)")
            continue
            
        print(f"\n---> Processing Brand: {brand_key.upper()} (History ID: {history_id})")
        
        # Load brand info to create personalized campaign blueprint
        brand_json, persona_json = AssetManager.extract_brand_and_persona(history_id)
        if not brand_json or not persona_json:
            print(f"  [ERROR] Could not load brand/persona data for {brand_key}. Skipping.")
            continue
            
        brand_name = brand_json.get("brandIdentity", {}).get("brandName", brand_display_name)
        
        # Primary product
        product_info = brand_identity = brand_json.get("brandIdentity", {})
        product_info = brand_identity.get("productInfo", {})
        primary_product = ""
        if isinstance(product_info, dict):
            primary_product = product_info.get("primary", "")
        if not primary_product:
            key_products = brand_identity.get("keyProducts", [])
            if key_products:
                primary_product = key_products[0]
            else:
                primary_product = "premium collection"
                
        # CTA Preference
        cta_pref = brand_identity.get("ctaPreference", "Shop Now")
        
        # Visual style
        visual_pref = brand_identity.get("visualStyle", "Modern, high-fashion aesthetic")
        
        # Campaign Blueprint
        campaign_blueprint = {
            "campaignGoal": f"Promote {brand_name} {primary_product} and drive conversions",
            "campaignType": "Product Showcase",
            "marketingObjective": "Sales & Conversions",
            "visualStyle": visual_pref,
            "videoLength": 30,
            "targetPlatform": "Instagram Reels",
            "cta": cta_pref
        }
        
        print(f"    Campaign Goal: {campaign_blueprint['campaignGoal']}")
        print(f"    Target Persona: {persona_json.get('name', 'Ideal Customer')}")
        print(f"    Visual Style: {campaign_blueprint['visualStyle']}")
        print(f"    CTA: {campaign_blueprint['cta']}")
        
        try:
            start_time = time.time()
            result = run_with_retries(pipeline, history_id, campaign_blueprint)
            elapsed = time.time() - start_time
            
            pkg_id = result["package_id"]
            results[brand_name] = {
                "status": "SUCCESS",
                "package_id": pkg_id,
                "duration_seconds": elapsed,
                "output_dir": f"video_prompt_generation/video_generation/outputs/{pkg_id}/",
                "zip_file": f"video_prompt_generation/video_generation/outputs/{pkg_id}.zip"
            }
            print(f"    [SUCCESS] Generated package {pkg_id} in {elapsed:.1f}s.")
        except Exception as e:
            print(f"    [FAILED] Error generating script: {e}")
            results[brand_name] = {
                "status": "FAILED",
                "error": str(e)
            }
            
        # Write summary log file after each brand's run to prevent losing progress if interrupted
        with open(summary_path, "w", encoding="utf-8") as sf:
            json.dump(results, sf, indent=2)
            
    print("\n======================================================================")
    print("BATCH GENERATION REPORT SUMMARY")
    print("======================================================================")
    print(f"{'Brand Name':<25} | {'Status':<10} | {'Package ID':<15} | {'Duration (s)':<12}")
    print("-" * 70)
    for brand_name, info in sorted(results.items()):
        status = info["status"]
        pkg_id = info.get("package_id", "N/A")
        dur = f"{info.get('duration_seconds', 0.0):.1f}" if "duration_seconds" in info else "N/A"
        print(f"{brand_name:<25} | {status:<10} | {pkg_id:<15} | {dur:<12}")
        
    print(f"\nFinal Summary JSON report updated at: {summary_path}")

if __name__ == "__main__":
    main()
