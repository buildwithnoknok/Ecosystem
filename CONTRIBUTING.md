# Contributing to noknok

Thank you for helping. Bug reports, ideas, documentation fixes, code and new products are all welcome.

## Where do I go?

| Your situation | What to do |
|---|---|
| The noknok app shows an error | Tap **Share report** in the app. It opens an email to us with the versions and the log. Check it, then send it. |
| Something doesn't work and you don't know why | [Open an issue in Ecosystem](https://github.com/buildwithnoknok/Ecosystem/issues). We find out where it belongs. |
| You know which repository has the problem | Open the issue [in that repository](#which-repository). |
| You want to change code or documentation | [Open a pull request](#suggest-a-change). For bigger changes, open an issue first. |
| You made your own product | Follow [Contributing a product](https://github.com/buildwithnoknok/poc#contributing-a-product-makers). |
| You found a security problem | **Do not open an issue.** [Write to us directly](#security-problems). |

An error code such as **E2** in the app? [Troubleshooting](https://buildwithnoknok.github.io/troubleshooting/) says what it means and what to do.

## Before you post: issues are public

Everyone can read an issue, including its pictures and logs. Please leave out:

- WiFi names and passwords
- setup codes, also on photos of a label or a screen

Read a report from the app before you paste any of it into an issue, and remove these details.

## Report a problem

You don't need to know the cause. "The LEDs don't light up on Smart Alarm Maxi" is a good start. Please tell us:

- **Product and modules:** what you built, and what is plugged in
- **What you did:** step by step, so that we can try the same
- **What you expected**, and **what happened instead**
- **How often:** every time, or only sometimes
- **Versions**, if you know them: app, brain and module firmware
- **Power:** which charger you use, if lights, restarts or missing modules are involved

Look through the existing issues first. If yours is already there, add what you know to it.

## Which repository?

Not sure? Use [Ecosystem](https://github.com/buildwithnoknok/Ecosystem/issues).

| About | Repository |
|---|---|
| Standards, guides, housing configurator, display planner | [Ecosystem](https://github.com/buildwithnoknok/Ecosystem) |
| A product: what it does, its settings, its script | [poc](https://github.com/buildwithnoknok/poc) |
| The brain: setup, WiFi, updates, the Python library `noknok.py` | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| PicoHub | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| Buzzer | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| Knob | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| LED Button | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| Display | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| LEDs (8x) | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| LEDs 16x | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| Module bootloaders | [I2C](https://github.com/buildwithnoknok/module-I2C-bootloader), [USB](https://github.com/buildwithnoknok/module-USB-bootloader) |
| The documentation website | [buildwithnoknok.github.io](https://github.com/buildwithnoknok/buildwithnoknok.github.io) |

The noknok app is not open source. Use **Share report**, or open an issue in Ecosystem.

## Suggest a change

1. **Bigger change? Open an issue first**, so that we don't work on the same thing twice. Small fixes, such as a typo or a broken link, can go straight to a pull request.
2. Fork the repository and make a branch.
3. Keep to one topic per pull request.
4. Open the pull request. Say what you changed, why, and how you tested it. If you could not test on real hardware, say so.

Contributions are published under the licence of the part you change: usually the repository's `LICENSE` file, unless the file or its folder's README says otherwise (the housing configurator is MIT).

## Make your own product

- **Only for yourself:** [Build your own product on your brain](https://github.com/buildwithnoknok/Ecosystem/blob/main/software/own-product.md). No review needed, and nothing is published.
- **For everybody, in the noknok app:** [Contributing a product](https://github.com/buildwithnoknok/poc#contributing-a-product-makers) lists the files, the checks and the review.

## Security problems

Please do not open a public issue or pull request. Write to [christopher@noknok.app](mailto:christopher@noknok.app) with what you found and how to reproduce it.
