# Git workflow

The organisers track commit history across all three rounds (rule 5.4), and a misleading commit can get us disqualified (rules 5.6 and 9). So every commit has to be real work, made when it says it was made, by the person who did it.

## Setup (hour 0)

1. Hardhik creates the repository on GitHub, adds the other three as collaborators and sends the link to the organisers (rule 5.2). Keep it accessible to judges throughout (rule 5.7).
2. The first commit depends on the organisers' answer:
   - If the earlier prototype is allowed: commit the existing project once, with a message such as "Prototype from the shortlisting round, as declared to the organisers".
   - If it isn't: start from an empty repository and rebuild. Each person rebuilds their own area.
3. Everyone sets their own name and email before committing:
   ```
   git config user.name "Your Name"
   git config user.email "the email on your GitHub account"
   ```

## Branches

- main always works. Never commit straight to main.
- One branch for each person and task, for example `hardhik/chapter-ask-api`, `hrishikesh/ask-chapter-page`, `vamshi/passage-retrieval`, `mohan/chapter-tests`.
- Merge with a pull request. Someone else glances at it, and Mohan runs the tests after the merge.

## Commits

- Commit whenever something small works, roughly every 30 to 60 minutes.
- Write messages that say what changed, for example "Add passage retrieval with word-overlap scoring". Avoid messages like "update" or "fix".
- Never commit backend/.env, API keys, node_modules, NCERT PDFs or large test files. .gitignore already covers .env and node_modules.
- Never rewrite or squash history that has already been pushed.

## Daily commands

```
git checkout main
git pull
git checkout -b yourname/task
# work, then
git add -A
git commit -m "What you did"
git push -u origin yourname/task
```
