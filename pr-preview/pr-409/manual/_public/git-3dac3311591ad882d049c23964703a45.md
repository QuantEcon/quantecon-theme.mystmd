# Using `git`

QuantEcon makes use of `git` and GitHub to manage changes and collaboration
for writing our Lecture series. 

## Branches and pull requests

There are a number of benefits when using pull requests to make changes to a
lecture repository.

Pull requests:

1. generate an HTML preview of the lecture or changes that you are about to commit
2. run additional checks such as link checking
3. confirm that the lecture executes in the server environment

A branch is essentially another copy of the repository that reflects another `state` that the repository is in. This could include changes to existing lectures or the addition of new lecture material.

It can be useful to work in a branch so that the `main` branch doesn't get modified until you are ready to make the change.

### Setting up a branch

**Step 1:** Always check you are up to date and center yourself around the `main` branch before making any changes

```bash
git checkout main
git pull
```

```{tip}
Use a `terminal` emulator that provides you with contextual information when inside 
of git repos. For example my terminal will always show which branch I am currently
editing in, and if there are any changes to the repo.
```

**Step 2:** Create and switch to a new branch **before** making edits

```bash
git checkout -b solow-model
```

`git` will return some useful information once this command completes. The `checkout -b` is essentially short hand to both `checkout` and `create` the branch named `solow-model`

```
(quantecon) ➜  manual git:(main) ✗ git checkout -b solow-model
Switched to a new branch 'solow-model'
```

**Step 3:** Make your changes

**Step 4:** Commit your changes

You can `commit` your changes in the typical way

```bash
git add .
git commit -m "<message>"
```

**Step 5:** Push your changes to GitHub

Once you're ready you can now push this branch to GitHub which will activate GitHub to prompt you to set up a pull request. Team members can review this pull request and you can review the generated HTML once GitHub Actions has completed executing.

```bash
git push origin solow-model
```

where `solow-model` is the name of the branch that you had created in **Step 2**

The output will look something like

```
(quantecon) ➜  manual git:(solow-model) git push origin solow-model 
Enumerating objects: 7, done.
Counting objects: 100% (7/7), done.
Delta compression using up to 10 threads
Compressing objects: 100% (4/4), done.
Writing objects: 100% (5/5), 1.40 KiB | 1.40 MiB/s, done.
Total 5 (delta 2), reused 0 (delta 0), pack-reused 0
remote: Resolving deltas: 100% (2/2), completed with 2 local objects.
remote: 
remote: Create a pull request for 'solow-model' on GitHub by visiting:
remote:      https://github.com/QuantEcon/manual/pull/new/solow-model
remote: 
To https://github.com/QuantEcon/manual
 * [new branch]      solow-model -> solow-model
 ```

:::{tip}
If you have **no** more changes to make to that branch it can be a good time to
switch back to the `main`. Otherwise it can be easy to open terminal in the future
and start editing in an `old` branch

```bash
git checkout main
```
:::

You can either click on the link in terminal or you can simply navigate to the repository page and GitHub will prompt you to set up a pull request at the top of the page.

```{figure} _static/github-pull-request-1.png
:alt: A GitHub repository home page with a yellow banner for a recently pushed branch and a Compare & pull request button
```

which will open a pull request

```{figure} _static/github-pull-request-2.png
:alt: The Open a pull request form on GitHub with a title filled in and a Create pull request button
```

where you can add a brief description of the changes and you can alert members of the team for `review`.

Click on `Create Pull Request` when you're done in the browser.

This will cause GitHub Actions to start building the repository and generating previews for your pull request

In this repository, the build also deploys a preview of the site and comments on the pull request with the link.
See {ref}`Documentation preview workflow <tools:github-actions:preview>` for how that works.

Lecture repositories build previews in the same way, through their own `ci.yml`.

**Step 6:** Merge your Pull Request

Once everyone is happy with the pull request we can merge it into the `main` branch

To fetch the latest `main` locally you can fetch it using the standard

```bash
git pull
```
