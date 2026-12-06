# Bad vs good tool design

| | Bad (`do_note`) | Good (`create_note`) |
| --- | --- | --- |
| Name | Vague, a user would never say "do note" | Matches what a user says: create a note |
| Description | None, so the model has to guess | Says when to use it and what it returns |
| Schema | a, b, c, with any(): no meaning, nothing validated | title and body with length limits |
| Output | Raw JSON text | Short text plus structured content |
| Annotations | None, host cannot tell what it changes | readOnly and destructive hints set |
| Errors | Whatever happens | Says what went wrong and what to do next |

The model chooses tools only from names, descriptions and schemas, so the
bad tool is picked less often and called with wrong arguments more often.