build-ApiFunction build-MigrateFunction:
	uv export --frozen --no-dev --no-emit-project --no-hashes -q -o "$(ARTIFACTS_DIR)/requirements.txt"
	uv pip install -q --target "$(ARTIFACTS_DIR)" --python-platform x86_64-manylinux_2_28 --python-version 3.12 --only-binary :all: -r "$(ARTIFACTS_DIR)/requirements.txt"
	rm "$(ARTIFACTS_DIR)/requirements.txt"
	cp -r app migrations run.sh "$(ARTIFACTS_DIR)/"
