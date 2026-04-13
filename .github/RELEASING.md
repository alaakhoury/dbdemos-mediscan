# Release Process

1. Bump version in `app/pyproject.toml` and `app/src/med_dosing_app/_version.py`
2. Build: `cd app && UV_OFFLINE=1 apx build`
3. Deploy: `databricks bundle deploy --profile mediscan`
4. Restart: `databricks bundle run med-dosing-app-app --profile mediscan`
5. Tag the release: `git tag v0.x.x && git push --tags`
