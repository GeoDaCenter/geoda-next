# Publishing the web app

Publish a [GitHub Release](https://github.com/GeoDaCenter/geoda-next/releases/new) from a tag that includes the [Web release workflow](../../.github/workflows/web-release.yml). Use a version tag such as `v0.2.0`. Publishing a pre-release also updates the [live site](https://geodacenter.github.io/geoda-next/). Drafts, tag pushes and pushes to `main` leave the site unchanged.

The workflow runs TypeScript, regression parity and the Web build against the tagged commit. It verifies the offline files before uploading the Pages artifact. Only the deployment job receives Pages write access. If a check fails, the previous site stays live.

## Check a build without publishing

Open [Actions → Web release](https://github.com/GeoDaCenter/geoda-next/actions/workflows/web-release.yml), select **Run workflow** and choose a branch or tag. The manual run checks the build and uploads the artifact. The deployment job must show **Skipped**.

## Recover a failed release

For a transient failure, rerun the failed jobs on the original release run. Rerun all jobs if the artifact has expired. If the source needs a fix, publish a new version with the corrected commit. Rerunning an older release can replace a newer deployment.

Keep Pages set to **GitHub Actions** and allow release tags in the `github-pages` environment. The old `gh-pages` branch is retained as a snapshot.
