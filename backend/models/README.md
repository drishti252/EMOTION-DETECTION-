# Trained model artefacts

Copy the files exported from the training notebooks (spec section 4.3) into this folder:

```
backend/models/
├── face_cnn.keras              # or face_cnn.h5
├── face_class_indices.json     # json.dump(train_generator.class_indices, ...)
├── text_distilbert/            # trainer.save_model(...) + tokenizer.save_pretrained(...)
│   ├── config.json
│   ├── model.safetensors
│   └── tokenizer files (tokenizer.json, vocab.txt, tokenizer_config.json, special_tokens_map.json)
└── text_label_classes.json     # json.dump(list(label_encoder.classes_), ...)
```

When a file is missing, the backend serves that model in MOCK_MODE (simulated predictions,
clearly labelled in the UI). Restart the backend after copying the files.
