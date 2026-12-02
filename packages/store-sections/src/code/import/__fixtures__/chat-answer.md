Sure! Here's a simple landing page for your candle shop. You can change the colours in `:root` 🕯️

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <title>Dusk Candles</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="hero">
    <h1>Candles that slow the evening down</h1>
    <p>Hand poured in small batches with soy wax and cotton wicks.</p>
    <a class="cta" href="shop.html">Shop the collection</a>
  </header>
  <section class="story">
    <h2>Our story</h2>
    <p>We started at a kitchen table in 2019. <strong>Every candle</strong> is still poured by hand,<br>and tested for 40 hours.</p>
    <img src="images/workshop.jpg" alt="Our workshop">
  </section>
  <script src="script.js"></script>
</body>
</html>
```

And here is the CSS file:

```css
:root { --wax: #f4e9da; --flame: #c4622d; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: "Playfair Display", serif; background: var(--wax); color: #2d1f16; }
.hero { padding: 100px 24px; text-align: center; background: url("images/hero.jpg") center / cover, #2d1f16; color: #fff; }
.hero h1 { font-size: 48px; margin-bottom: 16px; }
.cta { display: inline-block; margin-top: 28px; padding: 14px 32px; background: var(--flame); color: #fff; text-decoration: none; border-radius: 4px; }
.story { max-width: 680px; margin: 0 auto; padding: 80px 24px; }
.story h2 { margin-bottom: 16px; }
.story img { width: 100%; margin-top: 24px; }
```

Let me know if you'd like me to add a contact form or a dark mode!
