# Local and GitHub synchronization workflow

This project is developed locally first. The owner has authorized routine synchronization of completed, reviewed changes with the configured GitHub repository. GitHub is used for source control and collaboration only; this workflow does not configure hosting or deploy the application.

## Normal delivery path

For each completed task:

1. Inspect the current branch, working tree, remotes, and recent history. Preserve unrelated user changes.
2. Finish the requested implementation and run the relevant checks. Report any failed or unavailable check accurately.
3. Review the complete diff and staged inventory. Exclude local databases, uploaded media, compliance evidence, credentials, environment files, dependencies, generated output, and test artifacts. Run a local secret-pattern scan and `git diff --cached --check` before committing.
4. Create a focused commit on a task branch from the current `main`. Use a descriptive message. Never amend, reset, rebase, force-push, or discard existing work as part of routine synchronization.
5. Push the task branch to `origin`, open a pull request targeting `main`, and include the change summary and check results.
6. Merge the pull request after required checks pass and the diff is reviewed. If repository rules require owner review or another approval, leave the PR ready for that approval and report it; do not bypass the rule.
7. Update the local `main` from the merged remote state, verify the working tree, and remove the task branch locally and remotely when safe.

The owner has authorized this routine push-and-merge cycle; do not request the same authorization for every ordinary task. Stop and report if GitHub authentication expires, the remote diverges unexpectedly, checks fail, permissions are insufficient, or sensitive files appear in the proposed commit. Do not solve these conditions by weakening checks or rewriting history.

## Authentication and privacy

- Authenticate with GitHub CLI in the developer's own terminal using `gh auth login -h github.com -w`, then complete GitHub's device authorization in the browser. Never ask the developer to paste a token or one-time code into chat.
- Check authentication with `gh auth status -h github.com`; do not print token values or inspect credential-store contents.
- Keep private credentials, local account passwords, session secrets, `.env` files, SQLite databases, uploaded images, and compliance evidence out of Git.
- Never inspect or use `VERCEL_TOKEN` as part of source synchronization.

## Exceptions

- If a pull request cannot be created or merged with the available repository permissions, preserve the pushed branch and provide its name and the required next action.
- Direct pushes to `main` are not the normal path. Use one only when the project owner explicitly requests it for a particular change and repository settings permit it.
- A successful merge is not a deployment and does not certify production readiness.
