# Repository configuration

This page documents a range of configurations used by QuantEcon projects when setting up new projects.

(config:repo:lecture)=
## Lectures

A QuantEcon lecture project should use the following configuration and defaults.

(config:repo:lecture:figure-size)=
### Figure style (defaults)

The `_config.yml` file should use:

```yaml
sphinx:
  config:
    # myst-nb config
    nb_render_image_options:
      width: 80%
```

within the `sphinx` and `config` section to enable `myst-nb` to set a default size and style.  

### GPU-enabled builds

(config:repo:lecture:gpu:support)=
#### Support files

For lectures that use GPU the standard admonition includes a link to a page that details the hardware used.

This page should use the reference:

```md
(status:machine-details)=
```



