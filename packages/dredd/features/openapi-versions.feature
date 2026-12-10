Feature: OpenAPI 3.0, 3.1 and 3.2 validation
  As a Dredd user
  In order to trust a green run
  I want every supported OpenAPI version to pass a conforming API and fail a broken one

  Scenario Outline: OpenAPI <version> response that <problem>
    Given I have the claims API description for OpenAPI "<version>"
    And I have the claims implementation with the "<case>" response
    When I run Dredd on the list operation
    Then the list test <result>

    Examples:
      | version | case     | problem                          | result |
      | 3.0.3   | good     | conforms                         | passes |
      | 3.0.3   | status   | has the wrong status code        | fails  |
      | 3.0.3   | missing  | misses a required field          | fails  |
      | 3.0.3   | type     | has a field of the wrong type    | fails  |
      | 3.0.3   | format   | breaks a string format           | fails  |
      | 3.0.3   | datetime | breaks the date-time format      | fails  |
      | 3.0.3   | null     | sends null for a non-null field  | fails  |
      | 3.0.3   | array    | sends an object, not an array    | fails  |
      | 3.0.3   | ctype    | has the wrong content type       | fails  |
      | 3.0.3   | header   | misses a required header         | fails  |
      | 3.0.3   | allof    | breaks an allOf part             | fails  |
      | 3.1.1   | good     | conforms                         | passes |
      | 3.1.1   | status   | has the wrong status code        | fails  |
      | 3.1.1   | missing  | misses a required field          | fails  |
      | 3.1.1   | type     | has a field of the wrong type    | fails  |
      | 3.1.1   | format   | breaks a string format           | fails  |
      | 3.1.1   | datetime | breaks the date-time format      | fails  |
      | 3.1.1   | null     | sends null for a non-null field  | fails  |
      | 3.1.1   | array    | sends an object, not an array    | fails  |
      | 3.1.1   | ctype    | has the wrong content type       | fails  |
      | 3.1.1   | header   | misses a required header         | fails  |
      | 3.1.1   | allof    | breaks an allOf part             | fails  |
      | 3.2.0   | good     | conforms                         | passes |
      | 3.2.0   | status   | has the wrong status code        | fails  |
      | 3.2.0   | missing  | misses a required field          | fails  |
      | 3.2.0   | type     | has a field of the wrong type    | fails  |
      | 3.2.0   | format   | breaks a string format           | fails  |
      | 3.2.0   | datetime | breaks the date-time format      | fails  |
      | 3.2.0   | null     | sends null for a non-null field  | fails  |
      | 3.2.0   | array    | sends an object, not an array    | fails  |
      | 3.2.0   | ctype    | has the wrong content type       | fails  |
      | 3.2.0   | header   | misses a required header         | fails  |
      | 3.2.0   | allof    | breaks an allOf part             | fails  |

  Scenario Outline: The whole conforming OpenAPI <version> API passes
    Given I have the claims API description for OpenAPI "<version>"
    And I have the claims implementation with the "good" response
    When I run Dredd
    Then the run reports "4 passing, 0 failing, 0 errors"

    Examples:
      | version |
      | 3.0.3   |
      | 3.1.1   |
      | 3.2.0   |
