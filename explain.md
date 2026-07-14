# ADNOVA Customer Persona Board Studio — Architecture & Technical Walkthrough

ADNOVA is a premium, AI-powered marketing studio application designed to ingest brand research JSON profiles, dynamically analyze their customer segment characteristics, and generate high-fidelity, agency-quality **Customer Persona Boards** using a hybrid AI generation and browser-side canvas rendering pipeline.

---

## 1. System Architecture

ADNOVA is structured around a decoupled **Client-Server Architecture**:

```mermaid
graph TD
    User([User]) -->|Upload Brand JSON| FE[React Frontend - Vite/Vite Proxy]
    FE -->|1. POST brand/persona context| BE[FastAPI Backend - Uvicorn]
    
    subgraph FastAPI Backend Server
        BE -->|2. Call creative parameters| CD[Stage 1: Gemini 2.5 Flash]
        CD -->|3. Creative Brief JSON| PromptBuilder[Prompt Compiler]
        PromptBuilder -->|4. Build Parallel Prompts| ParallelExec[ThreadPoolExecutor]
        ParallelExec -->|5. Image Prompt A| GeminiImage[Stage 2: Gemini Image Gen]
        ParallelExec -->|5. Image Prompt B| GeminiImage
        GeminiImage -->|6. Binary PNGs| Saver[Metadata & Image Serialization]
        Saver -->|7. Persist to Disk| Disk[backend/generated/ ID_avatar/bg.png & ID.json]
    end
    
    BE -->|8. Base64 Assets & Brief| FE
    FE -->|9. Composite Overlay & CSS Theme| Canvas[1080x1350px Render Canvas]
    FE -->|10. html-to-image| BlobDownload[Supersampled Binary Blob PNG]
```

---

## 2. Technology Stack

### Frontend Client
* **Framework**: React 19 (managed with Vite 8 for fast HMR and optimized bundlers).
* **Styling**: Modern Vanilla CSS, implementing glassmorphism, flexbox/grid layout structures, backdrop-filters, custom keyframe animations, and variable-based design tokens.
* **Icons**: `lucide-react` for clean, outline, lightweight SVG iconography.
* **Canvas Export**: `html-to-image` to generate high-resolution PNG snapshots of the composited client-side HTML canvas.

### Backend Server
* **Framework**: FastAPI (Python 3.12+), chosen for high-performance asynchronous request handling and automated API schema generation (OpenAPI/Pydantic).
* **Server**: Uvicorn (ASGI web server).
* **AI Orchestration**: Google GenAI SDK (`google-genai`), interfacing with Google's LLMs and image generation models.
* **Concurrency**: `concurrent.futures.ThreadPoolExecutor` to run parallel multi-asset image generation tasks, speeding up request fulfillment times.

---

## 3. Step-by-Step Execution Pipeline, Logic, and Model Mapping

Here is the exact step-by-step execution path of the application, showing the tech stack, logic approach, and AI models utilized at each phase:

| Step | Phase | Tech Stack | Logic & Approach | Model / Engine |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Ingestion & UI Parsing** | React 19, JavaScript File Reader | HTML5 Drag-and-drop triggers a `FileReader()` call to parse the uploaded brand JSON. Extracts persona items and navigates user to the segment choice view. | *None* |
| **2** | **Creative brief generation (Stage 1)** | FastAPI, `google-genai` SDK | Ingestion of brand and persona fields. Formulates a system-oriented creative director prompt. Requests a structured JSON response to map creative themes. | **gemini-2.5-flash** |
| **3** | **Visual prompts compilation** | Python (Pathlib) | Reads the base template constraint guidelines (`cc.txt` and `enhancement.txt`) and appends custom demographic dossiers. Applies UAE/Saudi Arabia dress rules. | *None (Deterministic logic)* |
| **4** | **Parallel asset generation (Stage 2)** | FastAPI, `concurrent.futures` | Submits prompts for the avatar and background concurrently to worker threads (`ThreadPoolExecutor`). Uses image modalities for visual output. | **gemini-2.5-flash-image** / **imagen-3.0-generate-002** |
| **5** | **Asset serialization & persistence** | Python (Pathlib, base64, uuid) | Generates a 12-char ID. Saves the generated images to disk as PNG files. Generates a reconstruction metadata JSON file. Encodes images to Base64 to return in the API response. | *None* |
| **6** | **Client-side theme styling** | React 19, CSS Variables | Loops through color arrays, converts RGB to hex, excludes light/transparent colors, and updates dynamic variables (`--brand-primary` and `--brand-secondary`). | *None* |
| **7** | **Visual canvas rendering** | React 19, CSS Grid / Flexbox | Mounts a `1080px` x `1350px` layout. Positions the background as an absolute cover layer and overlays the transparent avatar on top of it. | *None* |
| **8** | **Canvas responsive scaling** | CSS Transform, `ResizeObserver` | Monitors container dimensions and dynamically applies a CSS `scale()` transform to perfectly fit the board preview to any viewport resolution. | *None* |
| **9** | **Supersampled PNG export** | JS (`html-to-image`), Blob APIs | Performs browser-side canvas rendering. Generates a binary `Blob` object from the elements to prevent base64 data URL size limitation limits. | *None* |

---

## 4. Key Programmatic Logic Layers

### Dynamic Brand Color Extraction
To create a themed persona card, the backend automatically extracts brand colors using `extract_brand_colors_for_prompt()`:
1. It loops through the brand colors array in the uploaded JSON.
2. It filters out white, near-white, light gray, and transparent values.
3. It looks for hex colors and converts any `rgb()` values to hex.
4. The first valid color is designated as the `primary_brand_color`, and the second distinct color is set as the `secondary_brand_color`.

### Strict Prompt Separation
To prevent image generation models from merging the background and the avatar into a single flat image or a split screen:
1. The **Avatar Prompt** uses constraints from `enhancement.txt`, forcing a flat studio backdrop and prohibiting room features, furniture, or sky.
2. The **Background Prompt** uses constraints from `cc.txt`, forcing the environment to exclude people, faces, or text.
3. Both prompts receive the same light angle, color temperature, and color mood instructions to ensure the overlay looks natural.

### State Machine in Frontend (`App.jsx`)
The application transitions between states using the `screen` state variable:
* `upload`: Drops JSON, displays the user upload screen.
* `personas`: Prompts the user to select one of the parsed persona segments.
* `loading`: Displays progress checkpoints while the backend is processing.
* `result`: Renders the board canvas with download actions.
* `history`: Displays all previously generated boards from `/api/history`.
* `historyView`: Renders a selected board detail page from history.
