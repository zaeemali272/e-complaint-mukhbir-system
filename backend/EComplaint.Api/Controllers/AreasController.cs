using EComplaint.Api.Models;
using EComplaint.Api.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace EComplaint.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AreasController : ControllerBase
{
    private readonly DatabaseConnectionFactory _dbFactory;

    public AreasController(DatabaseConnectionFactory dbFactory)
    {
        _dbFactory = dbFactory;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<AreaDto>>> GetAreas()
    {
        var areas = new List<AreaDto>();

        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();

        const string sql = @"
            SELECT AreaId, AreaName, StationName, StationAddress
            FROM dbo.Areas
            ORDER BY AreaName ASC;";

        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            areas.Add(new AreaDto
            {
                AreaId = reader.GetInt32(0),
                AreaName = reader.GetString(1),
                StationName = reader.GetString(2),
                StationAddress = reader.GetString(3)
            });
        }

        return Ok(areas);
    }
}
