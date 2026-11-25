
## Deploying this project
This project is hosted on Vercel (project `tokenotter`, scope token-otter), served at https://www.tokenotter.com.
When the user asks to ship or update it, run `vercel deploy --prod --yes` from this folder. Secrets (RAZORPAY_*, LICENSE_SIGNING_KEY)
live in the Vercel project's environment, never in this repo. An older copy runs on Antideploy (id in .antideploy.json); it is no longer the main host.
