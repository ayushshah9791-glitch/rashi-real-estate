# Kaggle Free T4 GPU Pipeline for Shree Tower

1. Place your downloaded `kaggle.json` API token at `C:\Users\Ayush Sah\.kaggle\kaggle.json` (never paste keys in chat).
2. Upload `scripts/blender/` as a private Kaggle dataset named `shree-tower-assets` (set `"dataset_sources": ["<your-kaggle-username>/shree-tower-assets"]` and your username in `kernel-metadata.json`).
3. Run:
   ```powershell
   kaggle kernels push -p scripts/kaggle
   ```
4. Once finished (`256` Cycles GPU samples at `2048px`), download outputs back into `public/models/`:
   ```powershell
   kaggle kernels output <your-kaggle-username>/shree-tower-3d-gpu-baker -p public/models
   ```
