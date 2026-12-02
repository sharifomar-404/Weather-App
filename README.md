# Weather

A live weather website in English and Arabic, built with plain HTML, CSS and JavaScript.

**Live site:** https://sharifomar-404.github.io/Weather-App/

## Features

- Current weather, 24-hour forecast and 7-day forecast for any city
- City suggestions while you type, and weather for your current location
- Background and animated scene (sun, moon, clouds, rain, snow, storm) that follow the real weather
- Detail tiles: temperature, feels like, wind compass, humidity, UV index, air quality, dew point, pressure, visibility, moon phase, sun and moon times
- Red alert banner for forecast sandstorms, thunderstorms, strong wind, heavy rain, snow and extreme heat
- English and Arabic with a full right-to-left layout
- °C and °F
- Works on phones, tablets and desktops

## Built with

- HTML, CSS and JavaScript, with no frameworks or build tools
- Weather, air quality and city search from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Moon calculations adapted from [SunCalc](https://github.com/mourner/suncalc) (BSD 2-Clause)

## Security and privacy

- No API keys, no backend, no cookies and no tracking
- A Content Security Policy limits the page to Open-Meteo and Google Fonts
- All text from the API is added with `textContent`, never `innerHTML`
- Location is rounded to about 1 km before it's sent, and only after the user allows it
- Only the last place, unit and language are saved, in the browser's local storage

## Run it locally

Download the files and open `index.html` with a local server, such as the VS Code Live Server extension.

## Author

[Omar Sharif] ·
