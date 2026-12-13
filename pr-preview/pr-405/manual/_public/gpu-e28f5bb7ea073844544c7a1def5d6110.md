# Guide to GPU Setup and Configuration

This is a short guide to document the things that QuantEcon has learnt when
setting up `servers` to support GPU based workflows including using the 
new [jax](https://jax.readthedocs.io) library. 

Historically [jax](https://jax.readthedocs.io) has been very sensitive to the
hardware environment including the mix between:

1. Nvidia Drivers
2. CUDA
3. cuDNN

## OS

The OS of choice has been `Ubuntu`. 

We opt for the latest Desktop LTS release as it provides a graphical user environment
for local use as a terminal, in addition to being able to access the server remotely via ssh

## Installing SSH

The desktop version does not come with a `ssh` server installed

We follow [this guide](https://www.cyberciti.biz/faq/ubuntu-linux-install-openssh-server/)

```bash
sudo apt-get install openssh-server
```

and then enabling the service

```bash
sudo systemctl enable ssh --now
```

## Installing Tailscale

```{warning}
You will need credentials to add it to the Tailscale network
```

We need to provide access to the server using the private [QuantEcon Tailscale network](workflows/tailnet)

There are great [installation instructions here](https://tailscale.com/download/linux/ubuntu-2204)

```
curl -fsSL https://tailscale.com/install.sh | sh
```


## Installing NVIDIA CUDA and cuDNN

In my experience having control over the NVIDIA CUDA and cuDNN installs is better than
trying to use `apt` to get these libraries. 

```{tip}
Getting access to cuDNN will require an NVIDIA developer account
```

You can get the [CUDA installer from here](https://developer.nvidia.com/cuda-downloads)

You select the `OS`, `Architecture`, `Distribution`, and then `Version` 

This will then present you with the Installer type and I always use `deb (local)`

This will then present a set of install instructions such as:

```{figure} _static/nvidia-cuda-download.png
:alt: The NVIDIA CUDA download page with Linux, x86_64, Ubuntu, 22.04 and deb (local) selected, and the install commands shown below
```

```{tip}
CUDA comes packaged with a set of NVIDIA drivers.

For example: `cuda-repo-ubuntu2204-12-1-local_12.1.0-530.30.02-1_amd64.deb` comes with the `530.30.02` set of
NVIDIA drivers.

It is good to use this installer to set the driver as they are released jointly but if your driver support does
not work you may need to install the drivers separately. See [](installing-nvidia-drivers). 
```

---

To install [cuDNN](https://developer.nvidia.com/cudnn) you need to log in with a developer registration and 
click on `cuDNN Download` and then agree to the Terms and Conditions. 

```{figure} _static/nvidia-cudnn-download.png
:alt: The NVIDIA cuDNN download page listing local installers for Windows, Ubuntu, Debian and Red Hat
```

and make sure you select the correct version of `Ubuntu`

```{tip}
The [install instructions link](https://docs.nvidia.com/deeplearning/cudnn/installation/latest/linux.html) at the top
of that page is useful to help get the deb file installed.
```

(installing-jax)=
## Installing [JAX](https://docs.jax.dev)

Once you have installed `cuda` and `cudnn` libraries successfully you should then install jax
using the [CUDA installed locally instructions](https://docs.jax.dev/en/latest/installation.html#nvidia-gpu). 

```bash
pip install -U "jax[cuda13-local]"
```

The `-local` selector tells JAX to use the system-wide `cuda` / `cudnn` you installed above (rather than
the bundled CUDA wheels). It requires a compatible local CUDA and cuDNN — check the current minimum
versions in the [JAX installation guide](https://docs.jax.dev/en/latest/installation.html), as these move
with each JAX release.


(installing-nvidia-drivers)=
## Installing NVIDIA drivers

The drivers are relatively straight forward in linux

You should check the recommended version using the [nvidia driver tool](https://www.nvidia.com/download/index.aspx)

Then use the `ubuntu` graphical tool for installing `Additional drivers`

This can be accessed as a `tab` through `Software Update`


## Using an eGPU with Ubuntu

[This blog post](https://danstechjourney.com/posts/ubuntu_egpu_setup/) is an excellent resource
to help diagnose issues when using external GPUs (via Thunderbolt)

Specifically disabling Wayland in preference for `X11` by editing `/etc/gdm3/custom.conf` and 
uncommenting 

```bash
WaylandEnable=false
```

then edit `/usr/share/X11/xorg.conf.d/10-nvidia.conf` to enable external GPU support

```bash
Option "AllowExternalGpus" "True"
```  

These updates greatly improved the stability of using the eGPU for the quantecon server.