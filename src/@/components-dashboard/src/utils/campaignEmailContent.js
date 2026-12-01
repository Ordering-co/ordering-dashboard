// redesign content values, not design tokens. This is the HTML of the default email template a project saves and sends to its
// customers: its pixel values and colours are the customer's mail client's, which has no --od-* variables, so changing any value
// here changes the email that goes out, not the Dashboard's look. The UI literal guard does not reach this file on purpose — see
// docs/REDESIGN_PLAYBOOK.md §5, «Literales en toda la UI». Kept byte for byte as main built it (test: __tests__/campaignEmailContent.test.js).

export const defaultBodyContent = "<p>Hi [Recipient's Name]!</p><p>Ready to explore incredible flavors? At [Marketplace_Name], we offer a selection of the best dishes, fresh and ready for you. Enjoy a wide range of options for every taste—from quick bites to gourmet delights—all from the comfort of your home!</p><p>💥 <strong>Exclusive Offer</strong>: [Insert a special offer if you have one]<br>🍴 <strong>Variety</strong>: All you love, all in one place<br>⏱️ <strong>Fast &amp; Easy</strong>: Order in minutes</p><p>Visit us now and experience a new way to enjoy food 👉<a href='https://www.ordering.co/demo/' target='_blank'><button style='font-size: 9px;color: white;padding: 6px 11px; cursor: pointer; border-radius: 4px; background: #2C7BE5; border: none;'>[Link to your marketplace with hyperlink]</button></a></p><p>We look forward to serving you with unique flavors!<br>[Your Name]<br>[Marketplace_Name]</p>"

export const defaultSubjectContent = '🌟 Discover Delicious Flavors at [Marketplace_Name]! 🍲🍕'
