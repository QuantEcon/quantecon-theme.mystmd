# Using QuantEcon Servers

Some notes and tips when using QuantEcon servers

## SSH

Once you obtain the ip address from [](workflows/tailnet) you can connect to a server
using `ssh`

```bash
ssh -l <username> <ip>
```

This will provide you with a `terminal` interface where you can install Anaconda and any other
packages that you may need. 

(workflows:server:user_setup)=
## Setting up your user account

Once you log in to your account you will need to set up

1. Anaconda Python
2. JAX (if applicable)

### Anaconda

To install Anaconda you can copy the download address for the **latest** installer from
[this page](https://www.anaconda.com/download/success) (or browse the
[archive](https://repo.anaconda.com/archive/)) and use `wget` to obtain it, such as:

```bash
wget https://repo.anaconda.com/archive/Anaconda3-2025.12-2-Linux-x86_64.sh
```

you can then use this installer to install your local copy of Anaconda

```bash
bash Anaconda3-2025.12-2-Linux-x86_64.sh
```

```{tip}
The version above is only an example — always grab the current release. The shared
{ref}`quantecon environment <quantecon-environment>` pins the `anaconda` package version
(currently `2025.12`).
```

and run through the necessary installer steps.

### JAX

To setup JAX it is recommended you use:

```bash
pip install -U "jax[cuda13]"
```

This installs JAX with the bundled CUDA wheels and is the same selector used by the GPU lecture
repositories. If the server has a system-wide CUDA / cuDNN install you want JAX to use instead, use the
`-local` variant (`jax[cuda13-local]`) — see {ref}`Installing JAX <installing-jax>` for the local-CUDA
workflow.



## Using Jupyter notebooks via SSH

To use `jupyter notebooks` via `ssh` you can use port forwarding.

These instructions are from [this page](https://docs.anaconda.com/anaconda/user-guide/tasks/remote-jupyter-notebook/)

**Step 1:** Open an ssh connection with port-forwarding

```bash
# Replace <REMOTE_USER> with the remote server username
# Replace <REMOTE_HOST> with your remote server address
ssh -L 8080:localhost:8080 <REMOTE_USER>@<REMOTE_HOST>
```

```{tip}
If there are other users on the server you may want to choose a more unique `port` number
such as `9000` instead of `8080`
```

This will connect securely to the server and route port `8080` to your localhost.

**Step 2:** Once you have logged in via `ssh` (with port forwarding) you can run the following command on the server

```
jupyter notebook --no-browser --port=8080
```

Then you can copy the address from the terminal which will look like:

```bash
# Replace <token> with the session token printed by jupyter
http://127.0.0.1:8080/?token=<token>
```

and use it in a browser on your local computer to access `jupyter notebook` to connect to jupyter on the server.

:::{tip}
To use `jupyter lab` you just request the `lab` in the above command such as

```bash
jupyter lab --no-browser --port=8080
```
:::

```{seealso}
You can also use [vscode](workflow:server:vscode) to connect directly if you use `vscode`
```

## Using VNC and exporting a graphical desktop

```{admonition} In-Work
:class: warning
This section will be updated once we settle on a good graphical environment
to export
```

(workflow:server:vscode)=
## Working with a remote server in VS Code

[This guide](https://code.visualstudio.com/docs/remote/ssh) is a great resource for setting up SSH access to a remote server using VS Code.

The key steps are:

1. Install the `Remote-SSH` extension

```{figure} _static/ssh-download.png
:alt: The Remote - SSH extension page in the VS Code extensions view
```

2. Add the server to your SSH configuration file (`~/.ssh/config`) with the `Remote-SSH: Open Configuration File...` command from the Command Palette (`F1`), and give it a `Host` name.

3. Connect to the remote server using the `Remote-SSH: Connect to Host...` command from the Command Palette (`F1` or `⌘ + P`) and pick the `Host` name you added in the previous step.

```{figure} _static/ssh-connect1.png
:alt: The VS Code Command Palette filtered by ssh, listing commands that include Remote-SSH: Connect to Host
```

or click on the `Remote-SSH` icon in the bottom left of the VS Code window

```{figure} _static/ssh-connect2.png
:alt: The bottom left corner of the VS Code window, with the Open a Remote Window icon in the status bar
```

4. Once connected you can use the `File > Open Folder...` and `Terminal > New Terminal` commands to open folders and get a shell in the remote server.

5. Use `Remote-SSH: Open Configuration File...` again if you need to change the configuration later, for example to add an SSH key.

6. You can use the `Remote-SSH: Connect to Host...` command again to quickly connect to the saved hosts or configure a new one.

One benefit of using `Remote-SSH` is that it will port forward Jupyter Lab to your local machine so you can access it via the browser

```{figure} _static/ssh-jupyterlab.png
:alt: A VS Code notification that the application on port 8889 is available, with Open in Browser and Preview in Editor buttons
```

It also provides a graphical interface to the file system and terminal similar to what you would get if you were working locally.

Popular extentions such as `Live Server` also work well with `Remote-SSH` and allow you to view the rendered html in the browser.