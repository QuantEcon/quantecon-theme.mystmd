
(workflows/tailnet)=
# Using the `tailnet`

QuantEcon has a range of servers available on the `tailnet` private network.

| Name | Description |
|------|-------------|
|quantecon-gpu-server1 | Intel NUC Extreme i9 (Intel Core i9-9980HK), 32GB RAM, 1TB HDD, NVIDIA GeForce RTX 3080 (via Thunderbolt) |
|quantecon-gpu-server2 | 128GB RAM, 1TB HDD, NVIDIA GeForce GTX 1080 |

## Logging in

The QuantEcon `tailnet` is provided by [Tailscale](https://tailscale.com) which will need to be installed on
your local computer.

You will then need to:

1. log in to Tailscale with your GitHub credentials, and 
2. be an organization member of [QuantEcon](https://github.com/quantecon).

## Accessing servers

The [Tailscale application](https://tailscale.com/download/) provides access to the private network. 

Use Tailscale to get the IP address of the server.

You then use `ssh` to log in.

```bash
ssh -l <username> <server-ip>
```

Please contact QuantEcon to arrange for a user account on any given server.

You will then need to [set up your user account](#workflows:server:user_setup).