# VoiceOver script

Automated checks cover names, roles, contrast, focus and layout. They cannot tell you how the app sounds.
Nothing here has been run with a real screen reader yet. Run it, then write down what you heard.

Turn VoiceOver on with Cmd + F5 in Safari. VO means Control + Option.

| # | Do this | Listen for | Heard |
| --- | --- | --- | --- |
| 1 | Open `#/trip/dates`, press Tab, then Return | "Skip to content", then focus moves into the page | |
| 2 | Tab to the date options, use the arrow keys | Each option reads its dates, counts and price tier. No names. | |
| 3 | Activate "Lock Mar 14 to 21" | A dialog is announced, focus starts on "Keep voting open" | |
| 4 | Confirm | The new page heading, then "Dates locked" once | |
| 5 | Activate "Send Package A to the group" | "Package A is with the group" heading | |
| 6 | Open `#/approve`, activate "This doesn't work for me" | Dialog title and "Only Alex hears about this" | |
| 7 | Turn on "Include my name" | "On", then the updated preview of what Alex will see | |
| 8 | Send it | "Alex has your note", then "Sent to Alex privately" | |
| 9 | Open `#/trip/dates?state=loading` | "Loading Choose the dates" | |
| 10 | Open `#/trip/dates?state=error` | The error reads on its own, then "Try again" | |

Watch for anything read twice, anything silent, and any place where you lose track of where you are.
